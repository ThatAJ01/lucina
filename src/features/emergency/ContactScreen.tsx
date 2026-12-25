import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useActiveChild, useCanEdit } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord, useStore } from '@/data/store';
import { dialable } from '@/domain/emergency';
import type { Contact, ContactKind } from '@/domain/types';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { ChoiceChips } from '@/ui/Chips';
import { closeScreen } from '@/ui/close-screen';
import { Gone } from '@/ui/Gone';
import { FormError } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { TextField } from '@/ui/TextField';

import { CONTACT_KINDS } from './contact-kinds';

/** Adds a doctor or contact, or edits the one given by `id`. */
export function ContactScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const child = useActiveChild();
  const canEdit = useCanEdit(child?.id);
  const contact = useStore((s) => (id ? s.tables.contacts[id] : undefined));
  if (!child || !canEdit || (id && !contact)) return <Gone />;
  return <ContactForm childId={child.id} contact={contact ?? null} />;
}

function ContactForm({ childId, contact }: { childId: string; contact: Contact | null }) {
  const [kind, setKind] = useState<ContactKind>(contact?.kind ?? 'doctor');
  const [name, setName] = useState(contact?.name ?? '');
  const [phone, setPhone] = useState(contact?.phone ?? '');
  const [address, setAddress] = useState(contact?.address ?? '');
  const [notes, setNotes] = useState(contact?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!name.trim()) return setError(t('Enter a name'));
    if (phone.trim() && dialable(phone.trim()).length < 3) return setError(t('This is not a phone number'));
    saveRecord('contacts', {
      ...(contact ?? newEnvelope(childId)),
      deletedAt: null,
      kind,
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      notes: notes.trim(),
    });
    closeScreen();
  }

  return (
    <Screen
      hero={<HeaderBand tone="body" glyph="phone" title={contact ? contact.name : t('Doctor or contact')} />}
      footer={
        <>
          <FormError message={error} />
          <Button title={t('Save')} onPress={save} />
        </>
      }>
      <ChoiceChips
        label={t('Who is it')}
        value={kind}
        onChange={setKind}
        choices={(Object.keys(CONTACT_KINDS) as ContactKind[]).map((value) => ({ value, label: t(CONTACT_KINDS[value].label) }))}
      />
      <TextField label={t('Name')} maxLength={120} value={name} onChangeText={setName} />
      <TextField
        label={t('Phone')}
        maxLength={40}
        keyboardType="phone-pad"
        autoComplete="off"
        value={phone}
        onChangeText={setPhone}
      />
      <TextField label={t('Address')} maxLength={300} value={address} onChangeText={setAddress} />
      <TextField
        label={t('Opening hours and notes')}
        multiline
        maxLength={2000}
        value={notes}
        onChangeText={setNotes}
      />
      {contact && (
        <Button
          title={t('Delete contact')}
          kind="danger"
          onPress={() => {
            deleteRecord('contacts', contact.id);
            closeScreen();
          }}
        />
      )}
    </Screen>
  );
}
