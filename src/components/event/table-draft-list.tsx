import { StyleSheet, View } from "react-native";

import { DraftItemCard } from "@/components/event/draft-item-card";
import type { NewTable } from "@/data/table";

export function TableDraftList({ tables, onRemove }: {
  tables: NewTable[];
  onRemove: (index: number) => void;
}) {
  if (tables.length === 0) return null;

  return (
    <View style={styles.list}>
      {tables.map((table, index) => (
        <DraftItemCard
          key={index}
          name={table.label}
          price={table.tablePrice}
          detail={`${table.capacity} guest ${table.capacity === 1 ? "place" : "places"} · whole table`}
          onRemove={() => onRemove(index)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: 8 } });
