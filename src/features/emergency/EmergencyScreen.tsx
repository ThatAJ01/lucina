import { router } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { deviceCountry } from '@/data/device-locale';
import { useActiveChild, useCanEdit, useRecords, useUnits } from '@/data/hooks';
import { setMeta, useStore } from '@/data/store';
import { formatAge, formatDate, toDateKey } from '@/domain/dates';
import { dialable, EMERGENCY, type Country, type EmergencyLine } from '@/domain/emergency';
import { known } from '@/domain/entry-check';
import { growthSeries } from '@/domain/growth';
import type { Child, Contact, Entry } from '@/domain/types';
import { formatQuantity } from '@/domain/units';
import { type MessageKey, t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, IconButton, LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { ChoiceChips } from '@/ui/Chips';
import { Glyph, GlyphBadge } from '@/ui/Glyph';
import { FormError } from '@/ui/Notice';
import { Divider, Row } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { radius, space, useTheme } from '@/ui/theme';
import { useAction } from '@/ui/use-action';
import { Columns } from '@/ui/wide';

import { CONTACT_KINDS } from './contact-kinds';

const COUNTRIES: Record<Country, MessageKey> = {
  cz: 'Czechia', sk: 'Slovakia', gb: 'United Kingdom', us: 'United States', other: 'Another country',
};

const kindOf = (contact: Contact) => known(CONTACT_KINDS, contact.kind, 'other');

const inOrder = (a: Contact, b: Contact) =>
  Object.keys(CONTACT_KINDS).indexOf(a.kind) - Object.keys(CONTACT_KINDS).indexOf(b.kind) || a.name.localeCompare(b.name);

/** Everything needed when something is wrong. Works without a connection. */
export function EmergencyScreen() {
  const child = useActiveChild();
  const canEdit = useCanEdit(child?.id);
  const contacts = useRecords('contacts', child?.id);
  const entries = useRecords('entries', child?.id);
  const country = useStore((s) => s.meta.country) ?? deviceCountry();
  const { error, run } = useAction();

  const open = (url: string) =>
    run(async () => {
      try {
        await Linking.openURL(url);
      } catch {
        throw new Error(t('This device cannot open that.'));
      }
    });
  const call = (phone: string) => open(`tel:${dialable(phone)}`);
  const find = (address: string) =>
    open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`);

  return (
    <Screen
      page
      hero={
        <HeaderBand
          tone="body"
          glyph="cross"
          title={t('In an emergency')}
          detail={`${t(COUNTRIES[country])}. ${t('Tap a number to call')}`}
        />
      }
      footer={
        child && canEdit && (
          <Button title={t('Add a doctor or contact')} kind="secondary" icon="plus" onPress={() => router.push('/contact')} />
        )
      }>
      <Columns
        main={
          <>
            <View style={styles.lines}>
              {EMERGENCY[country].map((line, i) => (
                <CallButton key={line.dial} line={line} main={i === 0} onPress={() => call(line.dial)} />
              ))}
              {country === 'other' && (
                <Text variant="small" color="muted">
                  {t('112 works in the whole EU. Elsewhere, look up the local number now and add it below.')}
                </Text>
              )}
              <FormError message={error} />
            </View>

            {child && (
              <Section title={t('Doctors and contacts')}>
                {contacts.length === 0 && (
                  <Text color="muted">{t("Add your baby's doctor, the after-hours clinic and somebody close to you.")}</Text>
                )}
                {[...contacts].sort(inOrder).map((contact) => (
                  <Row
                    key={contact.id}
                    lead={<GlyphBadge name={kindOf(contact).glyph} tone={kindOf(contact).tone} size={46} />}
                    title={contact.name}
                    detail={[t(kindOf(contact).label), contact.phone, contact.notes].filter(Boolean).join(', ')}
                    onPress={canEdit ? () => router.push({ pathname: '/contact', params: { id: contact.id } }) : undefined}
                    end={
                      <View style={styles.actions}>
                        {contact.address !== '' && (
                          <IconButton
                            icon="map-marker-outline"
                            label={t('Find {name} on the map', { name: contact.name })}
                            onPress={() => find(contact.address)}
                          />
                        )}
                        {dialable(contact.phone) !== '' && (
                          <IconButton icon="phone" label={t('Call {name}', { name: contact.name })} onPress={() => call(contact.phone)} />
                        )}
                      </View>
                    }
                  />
                ))}
              </Section>
            )}

          </>
        }
        side={
          <>
            {child && <Facts child={child} entries={entries} canEdit={canEdit} />}

            <Section title={t('Where you are')}>
              <ChoiceChips
                value={country}
                onChange={(value) => setMeta('country', value)}
                choices={(Object.keys(COUNTRIES) as Country[]).map((value) => ({ value, label: t(COUNTRIES[value]) }))}
              />
            </Section>
          </>
        }
      />
    </Screen>
  );
}

function CallButton({ line, main, onPress }: { line: EmergencyLine; main: boolean; onPress: () => void }) {
  const theme = useTheme();
  // The ambulance has the strongest colour on the screen, in both looks.
  const background = main ? '#C2342B' : theme.sunken;
  const ink = main ? '#FFFFFF' : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Call {name}', { name: `${t(line.label)}, ${line.number}` })}
      onPress={onPress}
      style={({ pressed }) => [styles.call, { backgroundColor: background, opacity: pressed ? 0.8 : 1 }]}>
      <View style={styles.callText}>
        <Text variant={main ? 'title' : 'heading'} style={{ color: ink }}>{line.number}</Text>
        <Text variant="label" style={{ color: ink }}>{t(line.label)}</Text>
      </View>
      <Glyph name="phone" size={main ? 40 : 28} color={ink} />
    </Pressable>
  );
}

/** What the ambulance or the doctor asks for on the phone. */
function Facts({ child, entries, canEdit }: { child: Child; entries: readonly Entry[]; canEdit: boolean }) {
  const units = useUnits();
  const weight = growthSeries(child, entries, 'weight').at(-1);
  const facts: { label: MessageKey; value: string }[] = [
    { label: 'Name', value: child.name },
    {
      label: 'Born',
      value: `${formatDate(child.birthDate, { dateStyle: 'medium' })} (${formatAge(child.birthDate, toDateKey(new Date()))})`,
    },
    {
      label: 'Weight',
      value: weight ? `${formatQuantity('weight', weight.value, units)}, ${formatDate(weight.date)}` : '',
    },
    { label: 'Allergies', value: child.allergies },
    { label: 'Conditions and medicines', value: child.conditions },
    { label: 'Blood type', value: child.bloodType },
    { label: 'Insurance', value: child.insurance },
  ];
  return (
    <Section
      title={t('What they will ask')}
      action={
        canEdit && (
          <LinkButton title={t('Edit')} onPress={() => router.push({ pathname: '/child', params: { id: child.id } })} />
        )
      }>
      <View>
        {facts.map(({ label, value }) => (
          <View key={label}>
            <View style={styles.fact}>
              <Text color="muted" style={styles.factLabel}>{t(label)}</Text>
              <Text variant="label" color={value ? 'text' : 'muted'} style={styles.factValue} selectable>
                {value || t('Not filled in')}
              </Text>
            </View>
            <Divider />
          </View>
        ))}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  lines: { gap: space.s },
  call: { flexDirection: 'row', alignItems: 'center', minHeight: 72, borderRadius: radius.m, paddingHorizontal: space.l, paddingVertical: space.m },
  callText: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row' },
  fact: { flexDirection: 'row', gap: space.m, paddingVertical: space.m },
  factLabel: { flex: 2 },
  factValue: { flex: 3 },
});
