const DELIVERY_POINT_SOURCE = 'delivery_point';
const DEFAULT_SEVERITY = 'medium';

export class IncidentAssembler {
    static toResourceFromCommand(command) {
        return {
            transportOperationId: command.deliveryOrder.transportOperationId,
            deliveryStopId: command.deliveryOrder.id,
            reportedBy: command.reportedBy,
            source: DELIVERY_POINT_SOURCE,
            type: command.type,
            severity: DEFAULT_SEVERITY,
            description: command.description || command.type,
            affectedQuantity: command.affectedQuantity
        };
    }
}
