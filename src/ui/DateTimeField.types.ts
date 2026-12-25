export interface DateTimeFieldProps {
  label: string;
  value: Date;
  mode: 'date' | 'time' | 'datetime';
  onChange: (value: Date) => void;
}
