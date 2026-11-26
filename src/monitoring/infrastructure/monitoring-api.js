import { BaseApi } from '../../shared/infrastructure/base-api.js';
import { BaseEndpoint } from '../../shared/infrastructure/base-endpoint.js';

const vehiclesEndpointPath = import.meta.env.VITE_VEHICLES_ENDPOINT_PATH;
const iotDevicesEndpointPath = import.meta.env.VITE_IOT_DEVICES_ENDPOINT_PATH;
const alertsEndpointPath = import.meta.env.VITE_ALERTS_ENDPOINT_PATH;
const sensorReadingsEndpointPath = import.meta.env.VITE_SENSOR_READINGS_ENDPOINT_PATH;
const transportOperationsEndpointPath = import.meta.env.VITE_TRANSPORT_OPERATIONS_ENDPOINT_PATH;
const incidentsEndpointPath = import.meta.env.VITE_INCIDENTS_ENDPOINT_PATH;

export class MonitoringApi extends BaseApi {
    #vehiclesEndpoint;
    #devicesEndpoint;

    constructor() {
        super();
        this.#vehiclesEndpoint = new BaseEndpoint(this, vehiclesEndpointPath);
        this.#devicesEndpoint = new BaseEndpoint(this, iotDevicesEndpointPath);
    }

    getVehicles(organizationId) {
        return this.#vehiclesEndpoint.getAll({ organizationId });
    }

    getAllDevices() {
        return this.#devicesEndpoint.getAll();
    }

    getOperations(organizationId) {
        return this.http.get(transportOperationsEndpointPath, { params: { organizationId } });
    }

    getReadingsByDevice(iotDeviceId) {
        return this.http.get(sensorReadingsEndpointPath, { params: { iotDeviceId } });
    }

    getAlertsByDevice(iotDeviceId) {
        return this.http.get(alertsEndpointPath, { params: { iotDeviceId } });
    }

    createReading(readingResource) {
        return this.http.post(sensorReadingsEndpointPath, readingResource);
    }

    createAlert(alertResource) {
        return this.http.post(alertsEndpointPath, alertResource);
    }

    createIncident(incidentResource) {
        return this.http.post(incidentsEndpointPath, incidentResource);
    }

    configureSafeRange(iotDeviceId, safeRangeResource) {
        return this.http.post(`${iotDevicesEndpointPath}/${iotDeviceId}/safe-ranges`, safeRangeResource);
    }

    acknowledgeAlert(alertId, acknowledgedBy) {
        return this.http.post(`${alertsEndpointPath}/${alertId}/acknowledgments`, { acknowledgedBy });
    }
}
