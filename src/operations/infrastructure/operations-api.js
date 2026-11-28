import { BaseApi } from '../../shared/infrastructure/base-api.js';
import { BaseEndpoint } from '../../shared/infrastructure/base-endpoint.js';

const deliveryPointsEndpointPath = import.meta.env.VITE_DELIVERY_POINTS_ENDPOINT_PATH;
const incidentsEndpointPath = import.meta.env.VITE_INCIDENTS_ENDPOINT_PATH;

export class OperationsApi extends BaseApi {
    #deliveryPointsEndpoint;
    #incidentsEndpoint;

    constructor() {
        super();
        this.#deliveryPointsEndpoint = new BaseEndpoint(this, deliveryPointsEndpointPath);
        this.#incidentsEndpoint = new BaseEndpoint(this, incidentsEndpointPath);
    }

    getDeliveryPoints(organizationId) {
        return this.#deliveryPointsEndpoint.getAll({ organizationId });
    }

    getDeliveriesByDeliveryPoint(deliveryPointId) {
        return this.http.get(`${deliveryPointsEndpointPath}/${deliveryPointId}/deliveries`);
    }

    getIncidentsByOperation(transportOperationId) {
        return this.#incidentsEndpoint.getAll({ transportOperationId });
    }

    createIncident(incidentResource) {
        return this.#incidentsEndpoint.create(incidentResource);
    }
}
