import { useState } from 'react';
import { View } from 'react-native';

import { useActiveChild, useCanEdit, useMetrics, useSees } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord } from '@/data/store';
import type { Metric, MetricKind } from '@/domain/types';
import { type MessageKey, t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, IconButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { ChoiceChips } from '@/ui/Chips';
import { confirm } from '@/ui/confirm';
import { GlyphBadge } from '@/ui/Glyph';
import { Gone } from '@/ui/Gone';
import { FormError } from '@/ui/Notice';
import { Row } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { TextField } from '@/ui/TextField';

const KIND_LABEL: Record<MetricKind, MessageKey> = { number: 'Number', yesno: 'Yes or no', text: 'Text' };

/** Stats the family defines on top of the built-in ones. */
export function MetricsScreen() {
  const child = useActiveChild();
  const metrics = useMetrics(child?.id);
  const canEdit = useCanEdit(child?.id);
  const sees = useSees(child?.id);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [kind, setKind] = useState<MetricKind>('number');
  const [error, setError] = useState<string | null>(null);
  if (!child) return <Gone />;
  if (!sees('stats')) return <Gone message={t('This part is not shared with you.')} />;
  const childId = child.id;

  function add() {
    const trimmed = name.trim();
    if (!trimmed) return setError(t('Give it a name'));
    if (metrics.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) {
      return setError(t('You already have a stat with this name'));
    }
    saveRecord('metrics', {
      ...newEnvelope(childId),
      name: trimmed,
      unit: kind === 'number' ? unit.trim() : '',
      kind,
    });
    setName('');
    setUnit('');
    setError(null);
  }

  async function remove(metric: Metric) {
    const message = t('Values you already logged stay in the log but lose their name.');
    if (await confirm(t('Remove "{name}"?', { name: metric.name }), message, t('Remove'))) deleteRecord('metrics', metric.id);
  }

  return (
    <Screen
      hero={
        <HeaderBand
          tone="own"
          glyph="bars"
          title={t('Your own stats')}
          detail={t('Anything else you or your doctor want to follow')}
        />
      }>
      {metrics.length > 0 && (
        <View>
          {metrics.map((metric) => (
            <Row
              key={metric.id}
              lead={<GlyphBadge name="bars" tone="own" size={46} />}
              title={metric.name}
              detail={[t(KIND_LABEL[metric.kind]), metric.unit].filter(Boolean).join(', ')}
              end={
                canEdit && (
                  <IconButton
                    icon="trash-can-outline"
                    label={t('Remove {name}', { name: metric.name })}
                    onPress={() => void remove(metric)}
                  />
                )
              }
            />
          ))}
        </View>
      )}
      {canEdit && (
        <Section title={t('New stat')}>
          <TextField
            label={t('Name')}
            placeholder={t('For example Oxygen level')}
            maxLength={60}
            value={name}
            onChangeText={setName}
          />
          <ChoiceChips
            label={t('What do you enter')}
            value={kind}
            onChange={setKind}
            choices={(Object.keys(KIND_LABEL) as MetricKind[]).map((value) => ({ value, label: t(KIND_LABEL[value]) }))}
          />
          {kind === 'number' && (
            <TextField label={t('Unit')} placeholder={t('For example %')} maxLength={20} value={unit} onChangeText={setUnit} />
          )}
          <FormError message={error} />
          <Button title={t('Add stat')} onPress={add} />
        </Section>
      )}
    </Screen>
  );
}
