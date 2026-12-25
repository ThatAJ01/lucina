import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { deleteSharedChild, useAuth } from '@/data/auth';
import { useCanEdit, useUnits } from '@/data/hooks';
import { newId } from '@/data/new-record';
import { forgetChild, saveRecord, setMeta, useStore } from '@/data/store';
import { fromDateKey, toDateKey } from '@/domain/dates';
import type { Child, Sex } from '@/domain/types';
import { parseNumber, parseQuantity, toInput, unitLabel } from '@/domain/units';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { ChoiceChips } from '@/ui/Chips';
import { closeScreen } from '@/ui/close-screen';
import { confirm } from '@/ui/confirm';
import { DateTimeField } from '@/ui/DateTimeField';
import { FormError } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField, NumberField } from '@/ui/TextField';
import { useAction } from '@/ui/use-action';

import { AvatarPicker } from './AvatarPicker';

/** Adds a child, or edits the one given by `id`. */
export function ChildScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const child = useStore((s) => (id ? s.tables.children[id] : undefined));
  return <ChildForm child={child ?? null} />;
}

function ChildForm({ child }: { child: Child | null }) {
  const units = useUnits();
  const canEdit = useCanEdit(child?.id);
  const [name, setName] = useState(child?.name ?? '');
  const [birthDate, setBirthDate] = useState(() => (child ? fromDateKey(child.birthDate) : new Date()));
  const [sex, setSex] = useState<Sex | null>(child?.sex ?? null);
  const [weeks, setWeeks] = useState(child?.gestationWeeks?.toString() ?? '');
  const [weight, setWeight] = useState(toInput('weight', child?.birthWeightG, units));
  const [length, setLength] = useState(toInput('length', child?.birthLengthMm, units));
  const [head, setHead] = useState(toInput('length', child?.birthHeadMm, units));
  const [notes, setNotes] = useState(child?.notes ?? '');
  const [avatar, setAvatar] = useState(child?.avatar ?? '');
  const [bloodType, setBloodType] = useState(child?.bloodType ?? '');
  const [allergies, setAllergies] = useState(child?.allergies ?? '');
  const [conditions, setConditions] = useState(child?.conditions ?? '');
  const [insurance, setInsurance] = useState(child?.insurance ?? '');
  const { error, setError } = useAction();

  function save() {
    if (!name.trim()) return setError(t('Enter a name. A nickname is fine.'));
    const w = parseQuantity('weight', weight, units);
    if (!w.ok) return setError(`${t('Weight')}: ${w.error}`);
    if (w.value !== undefined && w.value > 9000) return setError(t('Birth weight: this is more than 9 kg (20 lb)'));
    const l = parseQuantity('length', length, units);
    if (!l.ok) return setError(`${t('Length')}: ${l.error}`);
    if (l.value !== undefined && l.value > 700) return setError(t('Birth length: this is more than 70 cm (27.5 in)'));
    const h = parseQuantity('length', head, units);
    if (!h.ok) return setError(`${t('Head circumference')}: ${h.error}`);
    if (h.value !== undefined && h.value > 500) return setError(t('Head circumference: this is more than 50 cm (19.7 in)'));
    const gestation = weeks.trim() ? parseNumber(weeks) : null;
    if (weeks.trim() && (gestation === null || !Number.isInteger(gestation) || gestation < 20 || gestation > 44)) {
      return setError(t('Weeks of pregnancy: enter a whole number from 20 to 44'));
    }

    const record: Child = {
      id: child?.id ?? newId(),
      name: name.trim(),
      birthDate: toDateKey(birthDate),
      sex,
      gestationWeeks: gestation,
      birthWeightG: w.value ?? null,
      birthLengthMm: l.value ?? null,
      birthHeadMm: h.value ?? null,
      notes: notes.trim(),
      avatar,
      bloodType: bloodType.trim(),
      allergies: allergies.trim(),
      conditions: conditions.trim(),
      insurance: insurance.trim(),
      updatedAt: child?.updatedAt ?? '',
      createdBy: child?.createdBy ?? null,
    };
    if (!record.updatedAt) record.updatedAt = new Date().toISOString();
    saveRecord('children', record);
    if (child) closeScreen();
    else {
      setMeta('activeChildId', record.id);
      router.dismissTo('/');
    }
  }

  const hero = <HeaderBand tone="feed" glyph="bird" title={child ? child.name : t('Who has hatched?')} />;

  if (!canEdit) {
    return (
      <Screen hero={hero}>
        <Text color="muted">{t('You can view this profile but not change it.')}</Text>
      </Screen>
    );
  }

  return (
    <Screen
      hero={hero}
      footer={
        <>
          <FormError message={error} />
          <Button title={t('Save')} onPress={save} />
        </>
      }>
      <TextField label={t('Name')} value={name} maxLength={80} onChangeText={setName} />
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <DateTimeField label={t('Date of birth')} mode="date" value={birthDate} onChange={setBirthDate} />
      <ChoiceChips
        label={t('Sex, for the growth charts')}
        value={sex}
        onChange={setSex}
        choices={[
          { value: 'female', label: t('Girl') },
          { value: 'male', label: t('Boy') },
          { value: null, label: t('Not set') },
        ]}
      />
      <Text variant="heading">{t('At birth')}</Text>
      <NumberField label={t('Weight')} suffix={unitLabel('weight', units)} value={weight} onChangeText={setWeight} />
      <NumberField label={t('Length')} suffix={unitLabel('length', units)} value={length} onChangeText={setLength} />
      <NumberField label={t('Head circumference')} suffix={unitLabel('length', units)} value={head} onChangeText={setHead} />
      <NumberField
        label={t('Weeks of pregnancy')}
        suffix={t('weeks')}
        hint={t('Growth is compared by corrected age if your baby was born before week 37.')}
        value={weeks}
        onChangeText={setWeeks}
      />
      <Text variant="heading">{t('For emergencies')}</Text>
      <TextField
        label={t('Allergies')}
        multiline
        maxLength={1000}
        value={allergies}
        onChangeText={setAllergies}
      />
      <TextField
        label={t('Conditions and medicines')}
        hint={t('Anything a doctor who does not know your baby should hear first.')}
        multiline
        maxLength={1000}
        value={conditions}
        onChangeText={setConditions}
      />
      <TextField label={t('Blood type')} placeholder={t('For example A+')} maxLength={10} value={bloodType} onChangeText={setBloodType} />
      <TextField label={t('Insurance')} hint={t('Company and number, if you want them at hand.')} maxLength={120} value={insurance} onChangeText={setInsurance} />
      <TextField
        label={t('Notes')}
        hint={t('For example what the hospital told you.')}
        multiline
        maxLength={4000}
        value={notes}
        onChangeText={setNotes}
      />
      {child && <DeleteChild child={child} />}
    </Screen>
  );
}

function DeleteChild({ child }: { child: Child }) {
  const { busy, error, run } = useAction();
  const userId = useAuth((s) => s.userId);
  const shared = useStore((s) => s.meta.sharedChildIds.includes(child.id));
  const role = useStore((s) => s.meta.members.find((m) => m.childId === child.id && m.userId === userId)?.role);
  if (shared && role !== 'owner') return null;

  const remove = () =>
    run(async () => {
      const message = shared
        ? t('Everything logged and imported is deleted for everyone this profile is shared with. This cannot be undone.')
        : t('Everything logged and imported is deleted. This cannot be undone.');
      if (!(await confirm(t('Delete the profile of {name}?', { name: child.name }), message, t('Delete')))) return;
      if (shared) await deleteSharedChild(child.id);
      else forgetChild(child.id);
      router.dismissTo('/');
    });

  return (
    <>
      <FormError message={error} />
      <Button title={t('Delete profile')} kind="danger" busy={busy} onPress={remove} />
    </>
  );
}
