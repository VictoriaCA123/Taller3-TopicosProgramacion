/**
 * @file Interfaz web del catalogo de muestras.
 *
 * Consume indistintamente la API REST o la API GraphQL del servidor: el
 * selector de la barra superior cambia el cliente activo sin alterar el resto
 * de la aplicacion, porque ambos clientes implementan el mismo contrato.
 *
 * @module public/app
 */

/* global window, document, fetch */

(() => {
  'use strict';

  /** Campos de la muestra solicitados en toda consulta GraphQL. */
  const SAMPLE_FIELDS = `
    id
    title
    description
    status
    properties
    collectedAt
    sector
    scan { integrity performedAt }
    createdAt
    updatedAt
  `;

  /**
   * Estado de la interfaz.
   *
   * @type {{
   *   api: 'REST' | 'GRAPHQL',
   *   samples: Array<object>,
   *   options: object | null,
   *   editingId: string | null
   * }}
   */
  const state = {
    api: 'REST',
    samples: [],
    options: null,
    editingId: null,
  };

  /**
   * Atajo para seleccionar un elemento del documento.
   *
   * @param {string} selector - Selector CSS.
   * @returns {HTMLElement} El primer elemento que coincide.
   */
  const $ = (selector) => document.querySelector(selector);

  /**
   * Devuelve el operador declarado en la barra superior.
   *
   * @returns {string} Nombre del operador.
   */
  const currentOperator = () => $('#operatorInput').value.trim() || 'anonimo';

  /**
   * Escapa texto para insertarlo de forma segura en el HTML.
   *
   * @param {unknown} value - Valor a escapar.
   * @returns {string} El texto escapado.
   */
  function escapeHtml(value) {
    return String(value ?? '').replace(
      /[&<>"']/g,
      (character) =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character],
    );
  }

  /**
   * Error de aplicacion que conserva el identificador de correlacion.
   */
  class ApiError extends Error {
    /**
     * @param {string} message - Mensaje legible del error.
     * @param {string | null} correlationId - Identificador de correlacion.
     */
    constructor(message, correlationId) {
      super(message);
      this.name = 'ApiError';
      this.correlationId = correlationId;
    }
  }

  /* ------------------------------------------------------------------ *
   * Cliente REST
   * ------------------------------------------------------------------ */

  /**
   * Cliente de la API REST.
   */
  const restClient = {
    /**
     * Ejecuta una peticion contra la API REST.
     *
     * @param {string} path - Ruta relativa a `/api`.
     * @param {object} [init] - Opciones de `fetch`.
     * @returns {Promise<unknown>} La carga util de la respuesta.
     * @throws {ApiError} Cuando el servidor responde con error.
     */
    async request(path, init = {}) {
      const response = await fetch(`/api${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          'X-Operator': currentOperator(),
          ...(init.headers ?? {}),
        },
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const detail = payload?.error;
        const message = [detail?.message, ...(detail?.details ?? [])]
          .filter(Boolean)
          .join(' | ');
        throw new ApiError(
          message || `La peticion fallo con codigo ${response.status}`,
          detail?.correlationId ?? response.headers.get('X-Correlation-Id'),
        );
      }

      return payload?.data;
    },

    /**
     * Lista las muestras aplicando filtros.
     *
     * @param {Record<string, string>} filters - Filtros activos.
     * @returns {Promise<Array<object>>} Las muestras encontradas.
     */
    listSamples(filters) {
      const query = new URLSearchParams(filters).toString();
      return this.request(`/samples${query ? `?${query}` : ''}`);
    },

    /**
     * Obtiene los catalogos de valores.
     *
     * @returns {Promise<object>} Estados, propiedades, sectores y transiciones.
     */
    loadOptions() {
      return this.request('/samples/options');
    },

    /**
     * Registra una muestra.
     *
     * @param {object} input - Datos de la muestra.
     * @returns {Promise<object>} La muestra creada.
     */
    createSample(input) {
      return this.request('/samples', { method: 'POST', body: JSON.stringify(input) });
    },

    /**
     * Edita una muestra existente.
     *
     * @param {string} id - Identificador de la muestra.
     * @param {object} input - Campos a modificar.
     * @returns {Promise<object>} La muestra actualizada.
     */
    updateSample(id, input) {
      return this.request(`/samples/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
    },

    /**
     * Cambia el estado de una muestra.
     *
     * @param {string} id - Identificador de la muestra.
     * @param {string} status - Estado solicitado.
     * @returns {Promise<object>} La muestra con su nuevo estado.
     */
    changeStatus(id, status) {
      return this.request(`/samples/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },

    /**
     * Elimina una muestra.
     *
     * @param {string} id - Identificador de la muestra.
     * @returns {Promise<unknown>} El identificador eliminado.
     */
    deleteSample(id) {
      return this.request(`/samples/${id}`, { method: 'DELETE' });
    },

    /**
     * Obtiene la bitacora de auditoria.
     *
     * @returns {Promise<Array<object>>} Las entradas mas recientes.
     */
    loadAudit() {
      return this.request('/observability/audit?limit=25');
    },

    /**
     * Obtiene las metricas acumuladas.
     *
     * @returns {Promise<Array<object>>} Las metricas por handler.
     */
    loadMetrics() {
      return this.request('/observability/metrics');
    },
  };

  /* ------------------------------------------------------------------ *
   * Cliente GraphQL
   * ------------------------------------------------------------------ */

  /**
   * Cliente de la API GraphQL.
   *
   * Los catalogos de valores, la auditoria y las metricas se siguen leyendo por
   * REST: son utilidades de la interfaz, no parte del dominio expuesto en el
   * esquema GraphQL.
   */
  const graphqlClient = {
    /**
     * Ejecuta una operacion GraphQL.
     *
     * @param {string} query - Documento GraphQL.
     * @param {object} [variables] - Variables de la operacion.
     * @returns {Promise<object>} Los datos devueltos por el servidor.
     * @throws {ApiError} Cuando la operacion devuelve errores.
     */
    async execute(query, variables = {}) {
      const response = await fetch('/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Operator': currentOperator(),
        },
        body: JSON.stringify({ query, variables }),
      });

      const payload = await response.json().catch(() => null);

      if (payload?.errors?.length) {
        const [firstError] = payload.errors;
        throw new ApiError(
          firstError.message,
          firstError.extensions?.correlationId ?? response.headers.get('X-Correlation-Id'),
        );
      }

      return payload?.data ?? {};
    },

    /**
     * Lista las muestras aplicando filtros.
     *
     * @param {Record<string, string>} filters - Filtros activos.
     * @returns {Promise<Array<object>>} Las muestras encontradas.
     */
    async listSamples(filters) {
      const data = await this.execute(
        `query Samples($filter: SamplesFilterInput) {
           samples(filter: $filter) { ${SAMPLE_FIELDS} }
         }`,
        { filter: Object.keys(filters).length > 0 ? filters : null },
      );
      return data.samples;
    },

    /**
     * Obtiene los catalogos de valores.
     *
     * @returns {Promise<object>} Estados, propiedades, sectores y transiciones.
     */
    loadOptions() {
      return restClient.loadOptions();
    },

    /**
     * Registra una muestra.
     *
     * @param {object} input - Datos de la muestra.
     * @returns {Promise<object>} La muestra creada.
     */
    async createSample(input) {
      const data = await this.execute(
        `mutation CreateSample($input: CreateSampleInput!) {
           createSample(input: $input) { ${SAMPLE_FIELDS} }
         }`,
        { input },
      );
      return data.createSample;
    },

    /**
     * Edita una muestra existente.
     *
     * @param {string} id - Identificador de la muestra.
     * @param {object} input - Campos a modificar.
     * @returns {Promise<object>} La muestra actualizada.
     */
    async updateSample(id, input) {
      const data = await this.execute(
        `mutation UpdateSample($id: ID!, $input: UpdateSampleInput!) {
           updateSample(id: $id, input: $input) { ${SAMPLE_FIELDS} }
         }`,
        { id, input },
      );
      return data.updateSample;
    },

    /**
     * Cambia el estado de una muestra.
     *
     * @param {string} id - Identificador de la muestra.
     * @param {string} status - Estado solicitado.
     * @returns {Promise<object>} La muestra con su nuevo estado.
     */
    async changeStatus(id, status) {
      const data = await this.execute(
        `mutation ChangeStatus($id: ID!, $status: SampleStatus!) {
           changeSampleStatus(id: $id, status: $status) { ${SAMPLE_FIELDS} }
         }`,
        { id, status },
      );
      return data.changeSampleStatus;
    },

    /**
     * Elimina una muestra.
     *
     * @param {string} id - Identificador de la muestra.
     * @returns {Promise<boolean>} `true` cuando la muestra fue eliminada.
     */
    async deleteSample(id) {
      const data = await this.execute(
        `mutation DeleteSample($id: ID!) { deleteSample(id: $id) }`,
        { id },
      );
      return data.deleteSample;
    },

    /**
     * Obtiene la bitacora de auditoria.
     *
     * @returns {Promise<Array<object>>} Las entradas mas recientes.
     */
    loadAudit() {
      return restClient.loadAudit();
    },

    /**
     * Obtiene las metricas acumuladas.
     *
     * @returns {Promise<Array<object>>} Las metricas por handler.
     */
    loadMetrics() {
      return restClient.loadMetrics();
    },
  };

  /**
   * Devuelve el cliente correspondiente a la API seleccionada.
   *
   * @returns {object} El cliente activo.
   */
  const client = () => (state.api === 'REST' ? restClient : graphqlClient);

  /* ------------------------------------------------------------------ *
   * Avisos
   * ------------------------------------------------------------------ */

  /**
   * Muestra un aviso temporal en la esquina inferior derecha.
   *
   * @param {string} message - Mensaje principal.
   * @param {'ok' | 'error'} [kind] - Tipo de aviso.
   * @param {string | null} [correlationId] - Identificador de correlacion.
   */
  function notify(message, kind = 'ok', correlationId = null) {
    const toast = document.createElement('div');
    toast.className = `toast toast--${kind}`;
    toast.innerHTML =
      escapeHtml(message) +
      (correlationId ? `<span class="toast__detail">trace ${escapeHtml(correlationId)}</span>` : '');

    $('#toasts').appendChild(toast);
    window.setTimeout(() => toast.remove(), kind === 'error' ? 7000 : 3500);
  }

  /* ------------------------------------------------------------------ *
   * Utilidades de formato
   * ------------------------------------------------------------------ */

  /**
   * Busca la etiqueta legible de un valor dentro de un catalogo.
   *
   * @param {Array<{value: string, label: string}>} options - Catalogo.
   * @param {string} value - Valor tecnico.
   * @returns {string} La etiqueta encontrada, o el valor original.
   */
  function labelOf(options, value) {
    return options?.find((option) => option.value === value)?.label ?? value;
  }

  /**
   * Da formato legible a una fecha.
   *
   * @param {string} isoDate - Fecha en formato ISO 8601.
   * @returns {string} La fecha formateada.
   */
  function formatDate(isoDate) {
    return new Date(isoDate).toLocaleString('es', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  /**
   * Convierte una fecha ISO al formato que espera un `input[type=datetime-local]`.
   *
   * @param {string} isoDate - Fecha en formato ISO 8601.
   * @returns {string} La fecha en formato `YYYY-MM-DDTHH:mm` en hora local.
   */
  function toLocalInputValue(isoDate) {
    const date = new Date(isoDate);
    const offsetMs = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
  }

  /* ------------------------------------------------------------------ *
   * Render
   * ------------------------------------------------------------------ */

  /**
   * Dibuja la lista de muestras.
   */
  function renderSamples() {
    const container = $('#sampleList');
    $('#resultCount').textContent = `${state.samples.length} resultado${
      state.samples.length === 1 ? '' : 's'
    }`;

    if (state.samples.length === 0) {
      container.innerHTML =
        '<div class="empty">No hay muestras que coincidan con los filtros aplicados.</div>';
      return;
    }

    container.innerHTML = state.samples.map(renderSampleCard).join('');
  }

  /**
   * Construye el HTML de una tarjeta de muestra.
   *
   * @param {object} sample - Muestra a representar.
   * @returns {string} El HTML de la tarjeta.
   */
  function renderSampleCard(sample) {
    const transitions = state.options?.transitions?.[sample.status] ?? [];

    const properties = sample.properties
      .map(
        (property) =>
          `<span class="badge badge--property">${escapeHtml(
            labelOf(state.options?.properties, property),
          )}</span>`,
      )
      .join('');

    const transitionButtons = transitions
      .map(
        (status) =>
          `<button type="button" class="button button--ghost button--mini" data-action="status"
             data-id="${sample.id}" data-status="${status}">
             ${escapeHtml(labelOf(state.options?.statuses, status))}
           </button>`,
      )
      .join('');

    const scan =
      sample.scan === null || sample.scan === undefined
        ? ''
        : `<span class="badge">integridad ${escapeHtml(sample.scan.integrity)}%</span>`;

    return `
      <article class="sample">
        <div class="sample__head">
          <div>
            <h3 class="sample__title">${escapeHtml(sample.title)}</h3>
            <span class="sample__id">${escapeHtml(sample.id)}</span>
          </div>
          <span class="badge badge--status-${escapeHtml(sample.status)}">
            ${escapeHtml(labelOf(state.options?.statuses, sample.status))}
          </span>
        </div>

        <p class="sample__description">${escapeHtml(sample.description)}</p>

        <div class="sample__meta">
          <span class="badge">${escapeHtml(labelOf(state.options?.sectors, sample.sector))}</span>
          <span class="badge badge--muted">${escapeHtml(formatDate(sample.collectedAt))}</span>
          ${scan}
          ${properties}
        </div>

        <div class="sample__actions">
          <span class="sample__actions-label">Mover a</span>
          ${transitionButtons || '<span class="badge badge--muted">estado terminal</span>'}
          <button type="button" class="button button--quiet button--mini"
            data-action="edit" data-id="${sample.id}">Editar</button>
          <button type="button" class="button button--danger button--mini"
            data-action="delete" data-id="${sample.id}">Eliminar</button>
        </div>
      </article>
    `;
  }

  /**
   * Dibuja la bitacora de auditoria.
   *
   * @param {Array<object>} entries - Entradas de auditoria.
   */
  function renderAudit(entries) {
    const container = $('#auditList');

    if (entries.length === 0) {
      container.innerHTML =
        '<div class="empty">Sin operaciones auditadas todavia. Crea o edita una muestra.</div>';
      return;
    }

    container.innerHTML = entries
      .map(
        (entry) => `
          <div class="trace">
            <span class="trace__action">${escapeHtml(entry.action)}</span>
            <span>${escapeHtml(entry.resource)}</span>
            <span class="badge badge--muted">${escapeHtml(entry.transport)}</span>
            <span>${escapeHtml(entry.operator)}</span>
            <span class="trace__spacer">${escapeHtml(formatDate(entry.occurredAt))}</span>
          </div>`,
      )
      .join('');
  }

  /**
   * Dibuja la tabla de metricas.
   *
   * @param {Array<object>} metrics - Metricas por handler.
   */
  function renderMetrics(metrics) {
    const container = $('#metricsList');

    if (metrics.length === 0) {
      container.innerHTML = '<div class="empty">Sin mediciones todavia.</div>';
      return;
    }

    container.innerHTML = metrics
      .map(
        (metric) => `
          <div class="trace">
            <span class="trace__signature">${escapeHtml(metric.signature)}</span>
            <span class="badge badge--muted">${escapeHtml(metric.layer)}</span>
            <span>${escapeHtml(metric.invocations)} llamadas</span>
            <span>${escapeHtml(metric.failures)} fallos</span>
            <span class="trace__spacer">prom ${escapeHtml(metric.averageDurationMs)} ms
              &middot; max ${escapeHtml(metric.maxDurationMs)} ms</span>
          </div>`,
      )
      .join('');
  }

  /**
   * Rellena los selectores y las casillas a partir de los catalogos.
   */
  function renderOptions() {
    const { statuses, properties, sectors } = state.options;

    const fill = (selector, options, placeholder) => {
      $(selector).innerHTML =
        (placeholder ? `<option value="">${placeholder}</option>` : '') +
        options
          .map((option) => `<option value="${option.value}">${escapeHtml(option.label)}</option>`)
          .join('');
    };

    fill('#filterStatus', statuses, 'Todos');
    fill('#filterSector', sectors, 'Todos');
    fill('#filterProperty', properties, 'Todas');
    fill('#sectorInput', sectors, null);
    fill('#statusInput', statuses, null);

    $('#propertiesInput').innerHTML = properties
      .map(
        (option) => `
          <label class="chip">
            <input type="checkbox" value="${option.value}" />
            ${escapeHtml(option.label)}
          </label>`,
      )
      .join('');
  }

  /* ------------------------------------------------------------------ *
   * Operaciones
   * ------------------------------------------------------------------ */

  /**
   * Lee los filtros activos del formulario.
   *
   * @returns {Record<string, string>} Los filtros con valor.
   */
  function readFilters() {
    const filters = {
      search: $('#filterSearch').value.trim(),
      status: $('#filterStatus').value,
      sector: $('#filterSector').value,
      property: $('#filterProperty').value,
    };

    return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''));
  }

  /**
   * Recarga la lista de muestras y los paneles de observabilidad.
   *
   * @returns {Promise<void>} Una promesa que se resuelve al terminar.
   */
  async function refresh() {
    try {
      state.samples = await client().listSamples(readFilters());
      renderSamples();
      await refreshObservability();
    } catch (error) {
      notify(error.message, 'error', error.correlationId);
    }
  }

  /**
   * Recarga la auditoria y las metricas.
   *
   * @returns {Promise<void>} Una promesa que se resuelve al terminar.
   */
  async function refreshObservability() {
    const [audit, metrics] = await Promise.all([
      client().loadAudit(),
      client().loadMetrics(),
    ]);
    renderAudit(audit);
    renderMetrics(metrics);
  }

  /**
   * Lee el formulario y construye el cuerpo de la peticion.
   *
   * @returns {object} Los datos de la muestra.
   */
  function readForm() {
    const selected = Array.from(
      document.querySelectorAll('#propertiesInput input:checked'),
    ).map((checkbox) => checkbox.value);

    return {
      title: $('#titleInput').value.trim(),
      description: $('#descriptionInput').value.trim(),
      properties: selected,
      collectedAt: new Date($('#collectedAtInput').value).toISOString(),
      sector: $('#sectorInput').value,
      status: $('#statusInput').value,
    };
  }

  /**
   * Devuelve el formulario a su estado inicial de alta.
   */
  function resetForm() {
    state.editingId = null;
    $('#sampleForm').reset();
    $('#sampleId').value = '';
    $('#editorTitle').textContent = 'Registrar muestra';
    $('#submitButton').textContent = 'Registrar';
    $('#cancelEdit').classList.add('hidden');
    $('#statusField').classList.add('hidden');
    $('#collectedAtInput').value = toLocalInputValue(new Date().toISOString());
    document
      .querySelectorAll('#propertiesInput input')
      .forEach((checkbox) => (checkbox.checked = false));
  }

  /**
   * Carga una muestra en el formulario para editarla.
   *
   * @param {string} id - Identificador de la muestra.
   */
  function startEditing(id) {
    const sample = state.samples.find((item) => item.id === id);
    if (sample === undefined) {
      return;
    }

    state.editingId = id;
    $('#sampleId').value = id;
    $('#titleInput').value = sample.title;
    $('#descriptionInput').value = sample.description;
    $('#collectedAtInput').value = toLocalInputValue(sample.collectedAt);
    $('#sectorInput').value = sample.sector;
    $('#statusInput').value = sample.status;
    $('#editorTitle').textContent = 'Editar muestra';
    $('#submitButton').textContent = 'Guardar cambios';
    $('#cancelEdit').classList.remove('hidden');
    $('#statusField').classList.remove('hidden');

    document.querySelectorAll('#propertiesInput input').forEach((checkbox) => {
      checkbox.checked = sample.properties.includes(checkbox.value);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------------------------------------------------ *
   * Eventos
   * ------------------------------------------------------------------ */

  /**
   * Registra los manejadores de eventos de la interfaz.
   */
  function bindEvents() {
    document.querySelectorAll('.api-switch__option').forEach((button) => {
      button.addEventListener('click', () => {
        document
          .querySelectorAll('.api-switch__option')
          .forEach((option) => option.classList.remove('is-active'));
        button.classList.add('is-active');
        state.api = button.dataset.api;
        notify(`Operando contra la API ${state.api}`);
        void refresh();
      });
    });

    document.querySelectorAll('.tabs__item').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tabs__item').forEach((item) => item.classList.remove('is-active'));
        tab.classList.add('is-active');
        $('#auditPanel').classList.toggle('hidden', tab.dataset.tab !== 'audit');
        $('#metricsPanel').classList.toggle('hidden', tab.dataset.tab !== 'metrics');
      });
    });

    $('#filterForm').addEventListener('submit', (event) => {
      event.preventDefault();
      void refresh();
    });

    $('#clearFilters').addEventListener('click', () => {
      $('#filterForm').reset();
      void refresh();
    });

    $('#resetForm').addEventListener('click', resetForm);
    $('#cancelEdit').addEventListener('click', resetForm);

    $('#sampleForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const payload = readForm();

      if (payload.properties.length === 0) {
        notify('Selecciona al menos una propiedad detectada', 'error');
        return;
      }

      try {
        if (state.editingId === null) {
          delete payload.status;
          await client().createSample(payload);
          notify('Muestra registrada');
        } else {
          await client().updateSample(state.editingId, payload);
          notify('Muestra actualizada');
        }
        resetForm();
        await refresh();
      } catch (error) {
        notify(error.message, 'error', error.correlationId);
      }
    });

    $('#sampleList').addEventListener('click', async (event) => {
      const button = event.target.closest('button[data-action]');
      if (button === null) {
        return;
      }

      const { action, id, status } = button.dataset;

      try {
        if (action === 'edit') {
          startEditing(id);
          return;
        }

        if (action === 'status') {
          await client().changeStatus(id, status);
          notify(`Muestra movida a ${status}`);
        }

        if (action === 'delete') {
          if (!window.confirm('Esta accion elimina la muestra del catalogo. Continuar?')) {
            return;
          }
          await client().deleteSample(id);
          notify('Muestra eliminada');
          if (state.editingId === id) {
            resetForm();
          }
        }

        await refresh();
      } catch (error) {
        notify(error.message, 'error', error.correlationId);
      }
    });
  }

  /**
   * Arranca la interfaz.
   *
   * @returns {Promise<void>} Una promesa que se resuelve cuando todo esta listo.
   */
  async function start() {
    bindEvents();

    try {
      state.options = await restClient.loadOptions();
      renderOptions();
      resetForm();
      await refresh();
    } catch (error) {
      notify(`No se pudo contactar al servidor: ${error.message}`, 'error', error.correlationId);
    }
  }

  void start();
})();
