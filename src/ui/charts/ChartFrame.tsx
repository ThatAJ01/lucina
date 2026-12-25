import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { t } from '@/i18n';

import { LinkButton } from '../Button';
import { Row } from '../Rows';
import { Text } from '../Text';
import { space } from '../theme';

export interface TableRow {
  label: string;
  value: string;
}

interface Props {
  title: string;
  /** The value under the finger, or a summary while nothing is touched. */
  readout: string;
  /** The same data as text, for screen readers and exact values. */
  table: readonly TableRow[];
  children: (width: number) => ReactNode;
}

/** Title, readout and a switch between drawing and numbers, shared by all charts. */
export function ChartFrame({ title, readout, table, children }: Props) {
  const [width, setWidth] = useState(0);
  const [asTable, setAsTable] = useState(false);
  return (
    <View style={styles.frame}>
      <View style={styles.header}>
        <View style={styles.text}>
          <Text variant="small" color="muted">{title}</Text>
          <Text variant="figure">{readout}</Text>
        </View>
        <LinkButton title={asTable ? t('Chart') : t('Numbers')} onPress={() => setAsTable(!asTable)} />
      </View>
      {asTable ? (
        table.map((row, i) => <Row key={i} title={row.label} end={<Text>{row.value}</Text>} />)
      ) : (
        <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>{width > 0 && children(width)}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { gap: space.m, paddingVertical: space.s },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.m },
  text: { flex: 1, gap: 2 },
});
