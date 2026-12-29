import React from 'react';
import { ResponsiveModal } from '../../ui/ds';
import PartyLedgerPanel from './PartyLedgerPanel';

const PartyLedgerDrawer = ({
  party,
  onClose,
  bankAccounts = [],
  entryForm,
  setEntryForm,
  savingEntry,
  onAddEntry,
  onDeleteEntry,
  onEditParty,
  onDeleteParty,
  onOpenSettle,
  todayKey,
}) => (
  <ResponsiveModal
    isOpen={Boolean(party)}
    onClose={onClose}
    title={party?.name || 'Party Statement'}
    subtitle={party ? `${party.partyType === 'vendor' ? 'Vendor' : 'Client'}${party.phone ? ` · ${party.phone}` : ''}` : ''}
    size="lg"
  >
    <PartyLedgerPanel
      party={party}
      bankAccounts={bankAccounts}
      entryForm={entryForm}
      setEntryForm={setEntryForm}
      savingEntry={savingEntry}
      onAddEntry={onAddEntry}
      onDeleteEntry={onDeleteEntry}
      onEditParty={onEditParty}
      onDeleteParty={onDeleteParty}
      onOpenSettle={onOpenSettle}
      showHeader={false}
      todayKey={todayKey}
    />
  </ResponsiveModal>
);

export default PartyLedgerDrawer;
