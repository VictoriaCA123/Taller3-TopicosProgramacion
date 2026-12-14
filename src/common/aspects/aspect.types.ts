/**
 * @file Vocabulario de Programacion Orientada a Aspectos usado en el proyecto.
 *
 * Define los tipos que modelan los conceptos clasicos de la AOP:
 *
 * - **Join point**: el punto concreto de la ejecucion que se intercepta. Aqui
 *   siempre es la invocacion de un metodo.
 * - **Advice**: el codigo transversal que se ejecuta alrededor del join point.
 *   Soporta las cinco variantes clasicas: `before`, `around`, `afterReturning`,
 *   `afterThrowing` y `after`.
 * - **Pointcut**: la expresion que selecciona los join points. En este proyecto
 *   el pointcut es declarativo: se expresa colocando el decorador del aspecto
 *   sobre los metodos que se quieren interceptar.
 * - **Weaving**: el proceso de combinar el advice con el metodo original. Lo
 *   realiza `weaveAspect` en tiempo de carga de la clase.
 *
 * @module common/aspects/aspect.types
 */

/**
 * Informacion del punto de ejecucion interceptado.
 */
export interface JoinPoint {
  /** Nombre de la clase que declara el metodo. */
  readonly className: string;
  /** Nombre del metodo interceptado. */
  readonly methodName: string;
  /** Firma legible `Clase.metodo`, usada en logs y metricas. */
  readonly signature: string;
  /** Argumentos con los que se invoco el metodo. */
  readonly args: readonly unknown[];
  /** Instancia sobre la que se invoca el metodo. */
  readonly instance: unknown;
}

/**
 * Funcion que ejecuta el metodo original. Un advice de tipo `around` decide si
 * la invoca, cuantas veces y con que argumentos.
 *
 * @param overrideArgs - Argumentos alternativos. Si se omiten se reutilizan los
 * argumentos originales del join point.
 * @returns El valor devuelto por el metodo original.
 */
export type ProceedFunction = (...overrideArgs: unknown[]) => unknown;

/**
 * Codigo transversal que se entreteje con un metodo de negocio.
 *
 * @typeParam TState - Tipo del estado que `before` comparte con los advices
 * posteriores (por ejemplo, la marca de tiempo de inicio).
 */
export interface AspectAdvice<TState = unknown> {
  /** Nombre del aspecto, usado en los logs para saber quien intercepto. */
  readonly name: string;

  /**
   * Se ejecuta antes del metodo original.
   *
   * @param joinPoint - Punto de ejecucion interceptado.
   * @returns Estado opcional que recibiran los advices posteriores.
   */
  before?(joinPoint: JoinPoint): TState | void;

  /**
   * Envuelve por completo al metodo original y controla su invocacion.
   *
   * @param joinPoint - Punto de ejecucion interceptado.
   * @param proceed - Funcion que ejecuta el metodo original.
   * @returns El valor que se devolvera al llamador.
   */
  around?(joinPoint: JoinPoint, proceed: ProceedFunction): unknown;

  /**
   * Se ejecuta cuando el metodo original termina sin lanzar errores.
   *
   * @param joinPoint - Punto de ejecucion interceptado.
   * @param result - Valor devuelto por el metodo original.
   * @param state - Estado producido por `before`.
   */
  afterReturning?(joinPoint: JoinPoint, result: unknown, state?: TState): void;

  /**
   * Se ejecuta cuando el metodo original lanza un error.
   *
   * @param joinPoint - Punto de ejecucion interceptado.
   * @param error - Error lanzado por el metodo original.
   * @param state - Estado producido por `before`.
   */
  afterThrowing?(joinPoint: JoinPoint, error: unknown, state?: TState): void;

  /**
   * Se ejecuta siempre al finalizar, haya error o no.
   *
   * @param joinPoint - Punto de ejecucion interceptado.
   * @param state - Estado producido por `before`.
   */
  after?(joinPoint: JoinPoint, state?: TState): void;
}
