import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { deleteDocument, fetchDocument, importDocument, MAX_FILE_BYTES } from '@/data/files/documents';
import { fileStore } from '@/data/files/file-store';
import { useActiveChild, useCanEdit } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { saveRecord, useStore } from '@/data/store';
import { fromDateKey, toDateKey } from '@/domain/dates';
import type { ChildDocument, DocumentKind } from '@/domain/types';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { ChoiceChips } from '@/ui/Chips';
import { closeScreen } from '@/ui/close-screen';
import { confirm } from '@/ui/confirm';
import { DateTimeField } from '@/ui/DateTimeField';
import { Gone } from '@/ui/Gone';
import { FormError } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { radius, useTheme } from '@/ui/theme';
import { useAction } from '@/ui/use-action';

import { DOCUMENT_KINDS } from './DocumentsScreen';
import type { PickedFile } from './pick-document';

const withoutEnding = (name: string) => name.replace(/\.[^.]{1,5}$/, '');

/** Shows the document given by `id`, or names a file that was just picked. */
export function DocumentScreen() {
  const { id, uri, name, mimeType } = useLocalSearchParams<{ id?: string } & Partial<Record<keyof PickedFile, string>>>();
  const child = useActiveChild();
  const document = useStore((s) => (id ? s.tables.documents[id] : undefined));
  if (!child) return <Gone />;
  if (document && !document.deletedAt) return <DocumentForm childId={child.id} document={document} />;
  if (!uri || !name || !mimeType) {
    return <Gone message={t('This document no longer exists.')} />;
  }
  return <DocumentForm childId={child.id} picked={{ uri, name, mimeType }} />;
}

interface FormProps {
  childId: string;
  document?: ChildDocument;
  picked?: PickedFile;
}

function DocumentForm({ childId, document, picked }: FormProps) {
  const canEdit = useCanEdit(childId);
  const [title, setTitle] = useState(document?.title ?? withoutEnding(picked?.name ?? '').slice(0, 200));
  const [kind, setKind] = useState<DocumentKind>(document?.kind ?? 'report');
  const [dated, setDated] = useState(document?.dated ?? toDateKey(new Date()));
  const [notes, setNotes] = useState(document?.notes ?? '');
  const { busy, error, setError, run } = useAction();

  const save = () =>
    run(async () => {
      if (!title.trim()) throw new Error(t('Give it a title'));
      const fields = { title: title.trim(), kind, dated, notes: notes.trim() };
      if (document) saveRecord('documents', { ...document, ...fields });
      else if (picked) {
        const size = await fileStore.sizeOf(picked.uri);
        if (size > MAX_FILE_BYTES) throw new Error(t('This file is too large. The limit is 20 MB.'));
        const record = { ...newEnvelope(childId), ...fields, fileName: picked.name.slice(-300), mimeType: picked.mimeType.slice(0, 150), sizeBytes: size };
        await importDocument(record, picked.uri);
      }
      closeScreen();
    });

  const remove = (existing: ChildDocument) =>
    run(async () => {
      const message = t('The file is deleted for everyone you share this profile with. This cannot be undone.');
      if (!(await confirm(t('Delete "{name}"?', { name: existing.title }), message, t('Delete')))) return;
      await deleteDocument(existing);
      closeScreen();
    });

  return (
    <Screen
      hero={<HeaderBand tone="diaper" glyph="file" title={document ? document.title : t('New document')} detail={picked?.name} />}
      footer={
        <>
          <FormError message={error} />
          {document && (
            <Button
              title={t('Open')}
              kind={canEdit ? 'secondary' : 'primary'}
              icon="open-in-new"
              busy={busy}
              onPress={() =>
                run(async () => {
                  await fetchDocument(document);
                  await fileStore.open(document);
                })
              }
            />
          )}
          {canEdit && <Button title={t('Save')} busy={busy} onPress={save} />}
        </>
      }>
      <Preview document={document} picked={picked} onError={setError} />
      {canEdit ? (
        <>
          <TextField label={t('Title')} maxLength={200} value={title} onChangeText={setTitle} />
          <ChoiceChips
            label={t('Kind')}
            value={kind}
            onChange={setKind}
            choices={(Object.keys(DOCUMENT_KINDS) as DocumentKind[]).map((value) => ({ value, label: t(DOCUMENT_KINDS[value]) }))}
          />
          <DateTimeField
            label={t('Date on the document')}
            mode="date"
            value={fromDateKey(dated)}
            onChange={(date) => setDated(toDateKey(date))}
          />
          <TextField label={t('Notes')} multiline maxLength={4000} value={notes} onChangeText={setNotes} />
        </>
      ) : (
        document?.notes ? <Text>{document.notes}</Text> : null
      )}
      {document && canEdit && <Button title={t('Delete document')} kind="danger" busy={busy} onPress={() => remove(document)} />}
    </Screen>
  );
}

/** Photos are shown right away; other files open in the phone's viewer. */
function Preview({ document, picked, onError }: Omit<FormProps, 'childId'> & { onError: (message: string) => void }) {
  const theme = useTheme();
  const isImage = (document ?? picked)?.mimeType.startsWith('image/') ?? false;
  const [uri, setUri] = useState<string | null>(picked?.uri ?? null);

  useEffect(() => {
    if (!document || !isImage) return;
    let current = true;
    fetchDocument(document)
      .then(() => fileStore.imageUri(document))
      .then((found) => current && setUri(found))
      .catch((reason: unknown) => current && onError(reason instanceof Error ? reason.message : String(reason)));
    return () => {
      current = false;
    };
    // The file of a document never changes, only its description does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document?.id, isImage]);

  if (!isImage || !uri) return null;
  return (
    <Image
      source={{ uri }}
      resizeMode="contain"
      accessibilityLabel={document?.title ?? picked?.name}
      style={[styles.image, { backgroundColor: theme.sunken }]}
    />
  );
}

const styles = StyleSheet.create({ image: { width: '100%', height: 280, borderRadius: radius.m } });
