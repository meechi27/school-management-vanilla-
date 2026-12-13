import { PlusIcon } from 'lucide-react';

import {
  ActionForm,
  Button,
  DataTable,
  RecordDrawer,
  ScreenFrame,
  StatCards,
  StatusBadge,
  useScreen,
} from '../components/ui.jsx';

export function SupplyRequestsPage() {
  const page = useScreen();
  const { state, sendAction } = page;
  const activeTab = page.tab || 'My Requests';

  const mySupplyRequests = state.supplyRequests.filter(
    (supplyRequest) => supplyRequest.requesterId === 'teacher',
  );

  const supplyRequestForm = page.form && {
    type: 'CREATE_SUPPLY_REQUEST',
    title: 'New Supply Request',
    fields: [
      { name: 'department', label: 'Department', placeholder: 'e.g. Science, Mathematics', required: true },
      {
        name: 'reason',
        label: 'Justification',
        type: 'textarea',
        placeholder: 'Why are these supplies needed?',
        wide: true,
        required: true,
      },
      {
        name: 'items',
        label: 'Requested items',
        type: 'item-lines',
        items: state.items,
        wide: true,
        required: true,
      },
    ],
    transform: (formValues) => ({
      department: formValues.department,
      reason: formValues.reason,
      items: formValues.items.map((requestedItem) => ({
        itemId: requestedItem.itemId,
        quantity: Number(requestedItem.quantity),
      })),
    }),
  };

  const receivedMaterials = mySupplyRequests
    .filter((supplyRequest) => supplyRequest.status === 'fulfilled')
    .flatMap((supplyRequest) =>
      supplyRequest.items.map((requestedItem) => ({
        ...requestedItem,
        id: `${supplyRequest.id}-${requestedItem.itemId}`,
        supplyRequest,
      })),
    );

  const supplyRequestColumns = [
    { key: 'reference', label: 'Reference' },
    { key: 'createdAt', label: 'Date' },
    {
      key: 'items',
      label: 'Items',
      render: (supplyRequest) =>
        supplyRequest.items
          .map((line) => {
            const item = state.items.find((i) => i.id === line.itemId);
            return `${item?.name ?? line.itemId} ×${line.quantity}`;
          })
          .join(', '),
    },
    {
      key: 'status',
      label: 'Status',
      render: (supplyRequest) => <StatusBadge value={supplyRequest.status} />,
    },
    { key: 'reason', label: 'Justification' },
  ];

  const receivedMaterialColumns = [
    {
      key: 'itemId',
      label: 'Item',
      render: (requestedItem) =>
        state.items.find((stockItem) => stockItem.id === requestedItem.itemId)?.name,
    },
    { key: 'quantity', label: 'Quantity' },
    {
      key: 'issuedAt',
      label: 'Issue Date',
      render: (requestedItem) => requestedItem.supplyRequest.issuedAt,
    },
    {
      key: 'reference',
      label: 'Request',
      render: (requestedItem) => requestedItem.supplyRequest.reference,
    },
  ];

  return (
    <>
      <div className="supply-requests-page">
        <ScreenFrame
          activeTab={activeTab}
          action={
            activeTab === 'My Requests' && (
              <Button onClick={() => page.setForm(true)}>
                <PlusIcon aria-hidden="true" />
                New Request
              </Button>
            )
          }
          description="Request school materials and review completed deliveries."
          onTab={page.setTab}
          tabs={['My Requests', 'Received Materials']}
          title="Supply Requests"
        >
          {activeTab === 'My Requests' && (
            <>
              <StatCards
                className="stat-grid--requests"
                items={[
                  { label: 'Total Requests', value: mySupplyRequests.length },
                  {
                    label: 'Pending',
                    value: mySupplyRequests.filter(
                      (supplyRequest) => supplyRequest.status === 'pending',
                    ).length,
                  },
                  {
                    label: 'Fulfilled',
                    value: mySupplyRequests.filter(
                      (supplyRequest) => supplyRequest.status === 'fulfilled',
                    ).length,
                  },
                ]}
              />
              <DataTable
                columns={supplyRequestColumns}
                empty="No supply requests yet. Click 'New Request' to ask for materials."
                onRowClick={page.setSelected}
                rows={mySupplyRequests}
                searchKeys={['reference', 'department']}
              />
            </>
          )}

          {activeTab === 'Received Materials' && (
            <DataTable
              columns={receivedMaterialColumns}
              empty="No materials issued yet. Fulfilled requests will appear here."
              rows={receivedMaterials}
            />
          )}
        </ScreenFrame>
      </div>

      {supplyRequestForm && (
        <ActionForm
          config={supplyRequestForm}
          sendAction={sendAction}
          onClose={() => page.setForm(null)}
          state={state}
        />
      )}

      {page.selected && (
        <RecordDrawer
          fields={[
            ['Reference', page.selected.reference],
            ['Department', page.selected.department],
            ['Date', page.selected.createdAt],
            ['Status', <StatusBadge key="status" value={page.selected.status} />],
            ['Justification', page.selected.reason],
            [
              'Items',
              page.selected.items
                .map((line) => {
                  const item = state.items.find((i) => i.id === line.itemId);
                  return `${item?.name ?? line.itemId} ×${line.quantity}`;
                })
                .join(', '),
            ],
          ]}
          onClose={() => page.setSelected(null)}
          record={page.selected}
          title={`Supply Request · ${page.selected.reference}`}
        />
      )}
    </>
  );
}
