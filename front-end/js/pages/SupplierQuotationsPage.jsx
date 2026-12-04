import { useState } from 'react';

import {
  ActionForm,
  Button,
  DataTable,
  ScreenFrame,
  StatusBadge,
  formatMoney,
  useScreen,
} from '../components/ui.jsx';

export function SupplierQuotationsPage() {
  const screen = useScreen();
  const { state, sendAction } = screen;
  const tab = screen.tab || 'Received Requests';
  const [consultation, setConsultation] = useState(null);

  const supplierId = state.currentSupplierId;
  const openConsultations = state.consultations.filter(
    (item) => item.status === 'open' && item.supplierIds.includes(supplierId),
  );

  const formConfig = consultation && {
    type: 'SUBMIT_OFFER',
    title: `Submit Offer · ${consultation.reference}`,
    fields: [
      {
        name: 'items',
        label: 'Item prices',
        type: 'item-lines',
        items:
          state.purchaseRequests
            .find((req) => req.id === consultation.purchaseRequestId)
            ?.items.map((line) => ({
              ...state.items.find((item) => item.id === line.itemId),
              quantity: line.quantity,
            })) ?? [],
        withPrice: true,
        required: true,
        wide: true,
      },
      { name: 'deliveryDays', label: 'Delivery time (days)', type: 'number', min: 1, required: true },
      { name: 'paymentTerms', label: 'Payment terms', required: true },
      { name: 'warranty', label: 'Warranty', required: true },
      { name: 'countryOfOrigin', label: 'Country of origin', required: true },
      { name: 'validityDate', label: 'Offer validity', type: 'date', required: true },
      { name: 'commercialNotes', label: 'Commercial notes', type: 'textarea', wide: true },
    ],
    transform: (values) => ({
      ...values,
      consultationId: consultation.id,
      supplierId,
      deliveryDays: Number(values.deliveryDays),
      items: values.items.map((line) => ({
        itemId: line.itemId,
        quantity: Number(line.quantity),
        unitPrice: Number(line.unitPrice),
      })),
    }),
  };

  return (
    <>
      <ScreenFrame
        activeTab={tab}
        description="Review authorized school quotation requests and manage your commercial offers."
        onTab={screen.setTab}
        tabs={['Received Requests', 'My Offers']}
        title="Supplier Quotations"
      >
        {tab === 'Received Requests' && (
          <DataTable
            columns={[
              { key: 'reference', label: 'Consultation' },
              {
                key: 'purchaseRequestId',
                label: 'Purchase Request',
                render: (item) =>
                  state.purchaseRequests.find((req) => req.id === item.purchaseRequestId)?.reference,
              },
              { key: 'deadline', label: 'Deadline' },
              {
                key: 'items',
                label: 'Products',
                render: (item) =>
                  state.purchaseRequests.find((req) => req.id === item.purchaseRequestId)?.items.length,
              },
              {
                key: 'status',
                label: 'Status',
                render: (item) => <StatusBadge value={item.status} />,
              },
              {
                key: 'action',
                label: 'Action',
                render: (item) => {
                  const alreadySubmitted = state.offers.some(
                    (offer) =>
                      offer.consultationId === item.id && offer.supplierId === supplierId,
                  );
                  return (
                    <Button
                      disabled={alreadySubmitted}
                      onClick={() => setConsultation(item)}
                      variant={alreadySubmitted ? 'secondary' : 'primary'}
                    >
                      {alreadySubmitted ? 'Offer Submitted' : 'Submit Offer'}
                    </Button>
                  );
                },
              },
            ]}
            empty="No open quotation requests for this supplier right now."
            rows={openConsultations}
          />
        )}

        {tab === 'My Offers' && (
          <DataTable
            columns={[
              { key: 'reference', label: 'Offer' },
              {
                key: 'consultationId',
                label: 'Consultation',
                render: (item) =>
                  state.consultations.find((record) => record.id === item.consultationId)?.reference,
              },
              {
                key: 'totalAmount',
                label: 'Total',
                render: (item) => formatMoney(item.totalAmount),
              },
              { key: 'submittedAt', label: 'Submitted' },
              { key: 'validityDate', label: 'Valid until' },
              {
                key: 'status',
                label: 'Status',
                render: (item) => <StatusBadge value={item.status} />,
              },
            ]}
            rows={state.offers.filter((offer) => offer.supplierId === supplierId)}
          />
        )}
      </ScreenFrame>

      {consultation && (
        <ActionForm
          config={formConfig}
          onClose={() => setConsultation(null)}
          sendAction={sendAction}
          state={state}
        />
      )}
    </>
  );
}
