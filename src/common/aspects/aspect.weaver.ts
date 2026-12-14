/**
 * @file Weaver: entreteje un advice con un metodo de negocio.
 *
 * Es el motor de AOP propio del proyecto. Convierte cualquier
 * {@link AspectAdvice} en un decorador de metodo reutilizable, de modo que el
 * codigo transversal (logs, metricas, reintentos) viva en un unico lugar y los
 * servicios de dominio queden limpios.
 *
 * El tejido ocurre en tiempo de carga de la clase: se sustituye
 * `descriptor.value` por una funcion envolvente que invoca los advices y, en el
 * momento adecuado, al metodo original.
 *
 * @module common/aspects/aspect.weaver
 */

import 'reflect-metadata';
import type { AspectAdvice, JoinPoint, ProceedFunction } from './aspect.types';

/**
 * Determina si un valor se comporta como una promesa.
 *
 * @param value - Valor a evaluar.
 * @returns `true` cuando el valor expone un metodo `then`.
 */
function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as PromiseLike<unknown>).then === 'function'
  );
}

/**
 * Copia la metadata del metodo original hacia la funcion envolvente.
 *
 * Es un paso imprescindible del weaving: NestJS guarda en la metadata del
 * metodo informacion como las rutas HTTP o los parametros de GraphQL. Si se
 * reemplaza el metodo sin trasladar esa metadata, el framework deja de
 * reconocer el handler.
 *
 * @param source - Metodo original.
 * @param target - Funcion envolvente generada por el weaver.
 */
function copyMethodMetadata(source: (...args: never[]) => unknown, target: object): void {
  for (const key of Reflect.getOwnMetadataKeys(source)) {
    Reflect.defineMetadata(key, Reflect.getOwnMetadata(key, source), target);
  }
}

/**
 * Construye un decorador de metodo a partir de un advice.
 *
 * El decorador resultante actua como **pointcut declarativo**: cada metodo que
 * lo lleva queda incorporado al conjunto de join points del aspecto.
 *
 * @typeParam TState - Tipo del estado compartido entre advices.
 * @param advice - Codigo transversal a entretejer.
 * @returns Un decorador de metodo listo para usarse.
 *
 * @example
 * ```ts
 * const Trace = (): MethodDecorator =>
 *   weaveAspect({
 *     name: 'Trace',
 *     before: (jp) => console.log(`-> ${jp.signature}`),
 *     after: (jp) => console.log(`<- ${jp.signature}`),
 *   });
 *
 * class Service {
 *   @Trace()
 *   doWork(): void {}
 * }
 * ```
 */
export function weaveAspect<TState = unknown>(advice: AspectAdvice<TState>): MethodDecorator {
  return (
    target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ): PropertyDescriptor => {
    const originalMethod: unknown = descriptor.value;

    if (typeof originalMethod !== 'function') {
      throw new TypeError(
        `El aspecto "${advice.name}" solo puede aplicarse sobre metodos. ` +
          `Se intento aplicar sobre "${String(propertyKey)}".`,
      );
    }

    const method = originalMethod as (...args: unknown[]) => unknown;
    const className: string = (target as { constructor?: { name?: string } })?.constructor?.name ?? 'Anonima';
    const methodName: string = String(propertyKey);

    /**
     * Funcion envolvente que sustituye al metodo original.
     *
     * @param args - Argumentos de la invocacion interceptada.
     * @returns El valor producido por el metodo original o por el advice.
     */
    function wovenMethod(this: unknown, ...args: unknown[]): unknown {
      const joinPoint: JoinPoint = {
        className,
        methodName,
        signature: `${className}.${methodName}`,
        args,
        instance: this,
      };

      const proceed: ProceedFunction = (...overrideArgs: unknown[]): unknown =>
        method.apply(this, overrideArgs.length > 0 ? overrideArgs : args);

      let state: TState | undefined;

      /**
       * Ejecuta los advices del camino feliz.
       *
       * @param result - Valor devuelto por el metodo original.
       * @returns El mismo valor recibido.
       */
      const onSuccess = (result: unknown): unknown => {
        advice.afterReturning?.(joinPoint, result, state);
        advice.after?.(joinPoint, state);
        return result;
      };

      /**
       * Ejecuta los advices de error y vuelve a lanzar la excepcion.
       *
       * @param error - Error producido por el metodo original.
       * @throws El mismo error recibido, para no alterar el flujo del negocio.
       */
      const onFailure = (error: unknown): never => {
        advice.afterThrowing?.(joinPoint, error, state);
        advice.after?.(joinPoint, state);
        throw error;
      };

      try {
        state = (advice.before?.(joinPoint) ?? undefined) as TState | undefined;
        const outcome: unknown = advice.around
          ? advice.around(joinPoint, proceed)
          : proceed(...args);

        return isPromiseLike(outcome)
          ? Promise.resolve(outcome).then(onSuccess, onFailure)
          : onSuccess(outcome);
      } catch (error) {
        return onFailure(error);
      }
    }

    Object.defineProperty(wovenMethod, 'name', { value: methodName, configurable: true });
    copyMethodMetadata(method, wovenMethod);

    descriptor.value = wovenMethod;
    return descriptor;
  };
}
