import { DeliveryOrder } from '../domain/model/delivery-order.entity.js';

export class DeliveryOrderAssembler {
    static toEntityFromResource(resource, deliveryPoint, incidents) {
        const order = new DeliveryOrder(resource);
        order.deliveryPointName = deliveryPoint.businessName;
        order.hasReportedProblem = incidents.some(incident => incident.deliveryStopId === resource.id);
        return order;
    }
}
