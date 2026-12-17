import { useStudioStore } from "@/store/useStudioStore";

export const equipmentService = {
  listAll: () => useStudioStore.getState().equipments,
  listCategories: () => useStudioStore.getState().categories,
  listUnits: (equipmentId?: string) => {
    const units = useStudioStore.getState().units;
    return equipmentId ? units.filter((u) => u.equipment_id === equipmentId) : units;
  },
  findUnitByCodeOrSerial: (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return (
      useStudioStore
        .getState()
        .units.find(
          (u) =>
            u.qr_code.toLowerCase() === q ||
            u.serial_number.toLowerCase() === q ||
            u.serial_number.toLowerCase().includes(q) ||
            u.qr_code.toLowerCase().includes(q)
        ) ?? null
    );
  },
  upsertEquipment: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["upsertEquipment"]>) =>
    useStudioStore.getState().upsertEquipment(...args),
  addUnit: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["addUnit"]>) =>
    useStudioStore.getState().addUnit(...args),
  updateUnitStatus: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["updateUnitStatus"]>) =>
    useStudioStore.getState().updateUnitStatus(...args),
  deleteUnit: (...args: Parameters<ReturnType<typeof useStudioStore.getState>["deleteUnit"]>) =>
    useStudioStore.getState().deleteUnit(...args),
};
