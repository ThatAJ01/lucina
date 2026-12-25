import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { useActiveChild, useCanEdit, useRecords, useSees } from '@/data/hooks';
import { formatDate } from '@/domain/dates';
import { known } from '@/domain/entry-check';
import type { DocumentKind } from '@/domain/types';
import { type MessageKey, t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, LinkButton } from '@/ui/Button';
import { GlyphBadge } from '@/ui/Glyph';
import { Gone } from '@/ui/Gone';
import { FormError } from '@/ui/Notice';
import { Row } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { space } from '@/ui/theme';
import { useAction } from '@/ui/use-action';
import { Panel, Tiles } from '@/ui/wide';

import { pickFile, pickPhoto, type PickedFile } from './pick-document';

export const DOCUMENT_KINDS: Record<DocumentKind, MessageKey> = {
  report: 'Medical report',
  vaccination: 'Vaccination record',
  results: 'Test results',
  prescription: 'Prescription',
  insurance: 'Insurance',
  other: 'Other',
};

/** Papers from the hospital and the doctor, newest first. */
export function DocumentsScreen() {
  const child = useActiveChild();
  const canEdit = useCanEdit(child?.id);
  const sees = useSees(child?.id);
  const documents = useRecords('documents', child?.id);
  const { busy, error, run } = useAction();
  if (!child) return <Gone />;
  if (!sees('documents')) return <Gone message={t('This part is not shared with you.')} />;

  const pick = (choose: () => Promise<PickedFile | null>) =>
    run(async () => {
      const file = await choose();
      if (file) router.push({ pathname: '/document', params: { ...file } });
    });

  return (
    <Screen
      page
      hero={
        <HeaderBand
          tone="diaper"
          glyph="file"
          title={t('Documents')}
          detail={t('Hospital reports, vaccination records, test results')}
        />
      }
      footer={
        canEdit && (
          <>
            <FormError message={error} />
            <Button title={t('Import a file')} icon="file-upload-outline" busy={busy} onPress={() => pick(pickFile)} />
            <View style={styles.links}>
              {Platform.OS !== 'web' && <LinkButton title={t('Take a photo')} onPress={() => pick(() => pickPhoto('camera'))} />}
              <LinkButton title={t('Choose a photo')} onPress={() => pick(() => pickPhoto('library'))} />
            </View>
          </>
        )
      }>
      {documents.length === 0 && (
        <Text color="muted">
          {t('Nothing here yet. Import a PDF or photograph the paper, and you will have it with you at every visit.')}
        </Text>
      )}
      <Tiles>
        {[...documents]
          .sort((a, b) => b.dated.localeCompare(a.dated) || a.title.localeCompare(b.title))
          .map((document) => (
            <Panel key={document.id}>
              <Row
                lead={<GlyphBadge name={document.mimeType.startsWith('image/') ? 'picture' : 'file'} tone="diaper" size={46} />}
                title={document.title}
                detail={`${t(known(DOCUMENT_KINDS, document.kind, 'other'))}, ${formatDate(document.dated, { dateStyle: 'medium' })}`}
                onPress={() => router.push({ pathname: '/document', params: { id: document.id } })}
              />
            </Panel>
          ))}
      </Tiles>
    </Screen>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', justifyContent: 'center', gap: space.xl, paddingVertical: space.s },
});
