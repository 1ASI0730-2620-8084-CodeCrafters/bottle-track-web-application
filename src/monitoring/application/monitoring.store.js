import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { currentOrganizationId, currentUserId } from '../../iam/application/iam.facade.js';
import { MonitoringApi } from '../infrastructure/monitoring-api.js';
import { MonitoringAssembler } from '../infrastructure/monitoring.assemblers.js';

const monitoringApi = new MonitoringApi();

function latestOf(readingResources) {
    let latest = null;
    readingResources.forEach(reading => {
        if (!latest || reading.recordedAt > latest.recordedAt) latest = reading;
    });
    return latest;
}

const useMonitoringStore = defineStore('monitoring', () => {
    const organizationId = computed(() => currentOrganizationId());
    const userId = computed(() => currentUserId());
    const monitoredOperations = ref([]);
    const alerts = ref([]);
    const monitoringLoaded = ref(false);
    const isSaving = ref(false);
    const devices = ref([]);
    const devicesLoaded = ref(false);

    const pendingAlerts = computed(() => alerts.value.filter(alert => !alert.isAcknowledged));

    async function fetchMonitoring(organizationId) {
        monitoringLoaded.value = false;
        const [{ data: operationResources }, { data: vehicles }, { data: deviceResources }] = await Promise.all([
            monitoringApi.getOperations(organizationId),
            monitoringApi.getVehicles(organizationId),
            monitoringApi.getAllDevices()
        ]);

        const onRoute = operationResources.filter(operation => operation.status === 'dispatched' || operation.status === 'in_progress');
        monitoredOperations.value = await Promise.all(onRoute.map(async operation => {
            const vehicle = vehicles.find(item => item.id === operation.vehicleId);
            const device = deviceResources.find(item => item.vehicleId === operation.vehicleId);
            let latestReading = null;
            if (device) {
                const { data: readings } = await monitoringApi.getReadingsByDevice(device.id);
                latestReading = latestOf(readings.filter(reading => reading.transportOperationId === operation.id));
            }
            return MonitoringAssembler.toMonitoredOperation(operation, vehicle, device, latestReading);
        }));

        const vehicleIds = vehicles.map(vehicle => vehicle.id);
        const organizationDevices = deviceResources.filter(device => vehicleIds.includes(device.vehicleId));
        const responses = await Promise.all(organizationDevices.map(device => monitoringApi.getAlertsByDevice(device.id)));
        const alertResources = [];
        responses.forEach(response => response.data.forEach(resource => alertResources.push(resource)));
        alerts.value = alertResources.map(resource => {
            const operation = operationResources.find(item => item.id === resource.transportOperationId);
            return MonitoringAssembler.toAlert(resource, operation ? operation.code : '');
        });
        alerts.value.sort((first, second) => second.raisedAt.localeCompare(first.raisedAt));
        monitoringLoaded.value = true;
    }

    async function simulateReading(monitoredOperation) {
        isSaving.value = true;
        try {
            const resource = MonitoringAssembler.toSimulatedReadingResource(monitoredOperation);
            const { data } = await monitoringApi.createReading(resource);
            const reading = MonitoringAssembler.toReading(data);
            monitoredOperation.latestReading = reading;
            const alertTypes = monitoredOperation.device.evaluate(reading);
            for (const type of alertTypes) {
                const response = await monitoringApi.createAlert(MonitoringAssembler.toAlertResource(reading, type));
                alerts.value.unshift(MonitoringAssembler.toAlert(response.data, monitoredOperation.operationCode));
            }
            return { alertTypes, error: null };
        } catch (error) {
            return { alertTypes: [], error: 'request-failed' };
        } finally {
            isSaving.value = false;
        }
    }

    async function acknowledgeAlert(alert, acknowledgedBy) {
        if (alert.isAcknowledged) return 'alert-already-acknowledged';
        try {
            const { data } = await monitoringApi.acknowledgeAlert(alert.id, acknowledgedBy);
            alert.acknowledgedBy = data.acknowledgedBy;
            alert.acknowledgedAt = data.acknowledgedAt;
            return null;
        } catch (error) {
            return 'alert-not-acknowledged';
        }
    }

    async function fetchDevices(organizationId) {
        const [{ data: vehicles }, { data: deviceResources }] = await Promise.all([
            monitoringApi.getVehicles(organizationId),
            monitoringApi.getAllDevices()
        ]);
        const vehicleIds = new Set(vehicles.map(vehicle => vehicle.id));
        const orgDevices = deviceResources.filter(device => vehicleIds.has(device.vehicleId));
        devices.value = orgDevices.map(resource => MonitoringAssembler.toDevice(resource, vehicles));
        devicesLoaded.value = true;
    }

    async function updateSafeRange(device, range) {
        isSaving.value = true;
        try {
            const { data } = await monitoringApi.configureSafeRange(device.id, {
                safeTemperatureMin: range.safeTemperatureMin,
                safeTemperatureMax: range.safeTemperatureMax,
                impactThreshold: range.impactThreshold
            });
            device.safeTemperatureMin = data.safeTemperatureMin;
            device.safeTemperatureMax = data.safeTemperatureMax;
            device.impactThreshold = data.impactThreshold;
            return null;
        } catch (error) {
            return 'range-not-saved';
        } finally {
            isSaving.value = false;
        }
    }

    async function reportIncidentFromAlert(alert, { reportedBy, description }) {
        try {
            const resource = MonitoringAssembler.toIncidentResourceFromAlert(alert, reportedBy, description);
            await monitoringApi.createIncident(resource);
        } catch (error) {
            return 'incident-not-reported';
        }
        return acknowledgeAlert(alert, reportedBy);
    }

    return {
        organizationId,
        userId,
        devices,
        devicesLoaded,
        fetchDevices,
        updateSafeRange,
        reportIncidentFromAlert,
        monitoredOperations,
        alerts,
        pendingAlerts,
        monitoringLoaded,
        isSaving,
        fetchMonitoring,
        simulateReading,
        acknowledgeAlert
    };
});

export default useMonitoringStore;
