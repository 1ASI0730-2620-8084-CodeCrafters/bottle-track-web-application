import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { currentOrganizationId, currentUserId } from '../../iam/application/iam.facade.js';
import { OperationsApi } from '../infrastructure/operations-api.js';
import { DeliveryOrderAssembler } from '../infrastructure/delivery-order.assembler.js';
import { IncidentAssembler } from '../infrastructure/incident.assembler.js';

const operationsApi = new OperationsApi();

const useOperationsStore = defineStore('operations', () => {
    const organizationId = computed(() => currentOrganizationId());
    const userId = computed(() => currentUserId());
    const deliveryOrders = ref([]);
    const isLoading = ref(false);
    const loadError = ref(false);
    const isReporting = ref(false);

    const activeDeliveryOrders = computed(() => deliveryOrders.value.filter(order => !order.isRegistered && order.operationStatus !== 'cancelled'));
    const registeredDeliveryOrders = computed(() => deliveryOrders.value.filter(order => order.isRegistered));

    async function loadOrdersOf(deliveryPoint) {
        const { data: deliveries } = await operationsApi.getDeliveriesByDeliveryPoint(deliveryPoint.id);
        const operationIds = [];
        deliveries.forEach(delivery => {
            if (!operationIds.includes(delivery.transportOperationId)) operationIds.push(delivery.transportOperationId);
        });
        const responses = await Promise.all(operationIds.map(id => operationsApi.getIncidentsByOperation(id)));
        const incidents = [];
        responses.forEach(response => response.data.forEach(incident => incidents.push(incident)));
        return deliveries.map(delivery => DeliveryOrderAssembler.toEntityFromResource(delivery, deliveryPoint, incidents));
    }

    async function fetchDeliveryOrders(ownerUserId) {
        isLoading.value = true;
        loadError.value = false;
        try {
            const { data: deliveryPoints } = await operationsApi.getDeliveryPoints(organizationId.value);
            const ownPoints = deliveryPoints.filter(point => point.ownerUserId === ownerUserId);
            const ordersByPoint = await Promise.all(ownPoints.map(loadOrdersOf));
            const orders = [];
            ordersByPoint.forEach(pointOrders => pointOrders.forEach(order => orders.push(order)));
            orders.sort((first, second) => second.scheduledDate.localeCompare(first.scheduledDate));
            deliveryOrders.value = orders;
        } catch (error) {
            loadError.value = true;
        } finally {
            isLoading.value = false;
        }
    }

    async function reportReceptionProblem(command) {
        if (!command.isValid) return false;
        isReporting.value = true;
        try {
            await operationsApi.createIncident(IncidentAssembler.toResourceFromCommand(command));
            command.deliveryOrder.hasReportedProblem = true;
            return true;
        } catch (error) {
            return false;
        } finally {
            isReporting.value = false;
        }
    }

    return {
        organizationId,
        userId,
        deliveryOrders,
        activeDeliveryOrders,
        registeredDeliveryOrders,
        isLoading,
        loadError,
        isReporting,
        fetchDeliveryOrders,
        reportReceptionProblem
    };
});

export default useOperationsStore;
