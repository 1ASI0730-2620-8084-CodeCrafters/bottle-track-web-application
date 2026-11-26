import { Alert, IoTDevice, MonitoredOperation, SensorReading } from '../domain/model/iot-device.entity.js';

const IOT_ALERT_SOURCE = 'iot_alert';

export class MonitoringAssembler {
    static toUtcDate(value) {
        if (!value || value.endsWith('Z')) return value;
        return `${value}Z`;
    }

    static toReading(resource) {
        const reading = new SensorReading(resource);
        reading.recordedAt = this.toUtcDate(resource.recordedAt);
        return reading;
    }

    static toMonitoredOperation(operation, vehicle, deviceResource, latestReadingResource) {
        return new MonitoredOperation({
            operationId: operation.id,
            operationCode: operation.code,
            description: operation.description,
            vehiclePlateNumber: vehicle ? vehicle.plateNumber : '',
            device: deviceResource ? new IoTDevice(deviceResource) : null,
            latestReading: latestReadingResource ? this.toReading(latestReadingResource) : null
        });
    }

    static toDevice(resource, vehicles) {
        const vehicle = vehicles.find(item => item.id === resource.vehicleId);
        const device = new IoTDevice(resource);
        device.vehiclePlateNumber = vehicle ? vehicle.plateNumber : '';
        return device;
    }

    static toIncidentResourceFromAlert(alert, reportedBy, description) {
        return {
            transportOperationId: alert.transportOperationId,
            deliveryStopId: null,
            reportedBy,
            source: IOT_ALERT_SOURCE,
            type: alert.incidentType,
            severity: 'high',
            description,
            affectedQuantity: 0
        };
    }

    static toAlert(resource, operationCode) {
        const alert = new Alert(resource);
        alert.raisedAt = this.toUtcDate(resource.raisedAt);
        alert.operationCode = operationCode;
        return alert;
    }

    static toSimulatedReadingResource(monitoredOperation) {
        const device = monitoredOperation.device;
        const previous = monitoredOperation.latestReading;
        const isRiskyReading = Math.random() < 0.35;
        const range = device.safeTemperatureMax - device.safeTemperatureMin;
        let temperatureCelsius = device.safeTemperatureMin + range * (0.2 + Math.random() * 0.6);
        let impactForce = device.impactThreshold * Math.random() * 0.6;
        if (isRiskyReading) {
            temperatureCelsius = device.safeTemperatureMax + 1 + Math.random() * 4;
            if (Math.random() < 0.5) impactForce = device.impactThreshold + 0.2 + Math.random() * 2;
        }
        const latitude = previous && previous.latitude !== null ? previous.latitude : -12.0464;
        const longitude = previous && previous.longitude !== null ? previous.longitude : -77.0428;
        return {
            iotDeviceId: device.id,
            transportOperationId: monitoredOperation.operationId,
            recordedAt: new Date().toISOString(),
            latitude: Number((latitude - Math.random() * 0.004).toFixed(6)),
            longitude: Number((longitude - Math.random() * 0.004).toFixed(6)),
            temperatureCelsius: Number(temperatureCelsius.toFixed(1)),
            impactForce: Number(impactForce.toFixed(2))
        };
    }

    static toAlertResource(reading, type) {
        return {
            iotDeviceId: reading.iotDeviceId,
            transportOperationId: reading.transportOperationId,
            type
        };
    }
}
