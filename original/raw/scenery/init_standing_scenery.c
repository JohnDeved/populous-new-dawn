#include "../original.h"

// 004a67d0
/* Center scenery in its cell, give it its wood and register it on the ground */

void init_standing_scenery(T_object *param_1)

{
  ushort *pos;
  char cVar1;
  char cVar2;
  byte bVar3;
  byte bVar4;
  undefined2 uVar5;
  T_object *object;
  char cVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  ushort uVar12;
  char cVar13;
  undefined4 *puVar14;
  undefined4 *puVar15;
  undefined2 local_4a;
  undefined4 local_48;
  struct __attribute__((packed)) { undefined4 local_44; int local_40; ushort local_3c; char gap_38[2]; int local_38; ushort local_34; char gap_30[2]; int local_30; ushort local_2c; char gap_28[2]; int local_28; ushort local_24; char gap_20[2]; int local_20; ushort local_1c; char gap_18[2]; int local_18; ushort local_14; char gap_10[2]; int local_10; ushort local_c; char gap_8[2]; int local_8; ushort local_4; char tail[2]; } frame_44;

  object = param_1;
  bVar3 = param_1->model;
  param_1->tribe = -1;
  param_1->field_0x8f = (char)unit_type_array_scenery[bVar3].model;
  bVar4 = unit_type_array_scenery[bVar3].first_state;
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    object->state = bVar4;
    init_object_state(object);
  }
  pos = &object->x;
  *pos = (*pos & 0xfe00) + 0x100;
  object->y = (object->y & 0xfe00) + 0x100;
  insert_object_in_cell(object,pos);
  object->physics = unit_type_array_scenery[bVar3].physics;
  set_scenery_model(object,(byte)unit_type_array_scenery[bVar3].draw_type,
                    unit_type_array_scenery[bVar3].model);
  local_48 = CONCAT31(((B3 *)((uint8_t *)&(local_48) + 1))->v,(char)(*pos >> 8)) & 0xfffffffe;
  local_48 = CONCAT22(PART(local_48,2,2),CONCAT11((char)(object->y >> 8),(undefined1)local_48)) &
             0xfffffeff;
  refresh_scenery_flags(local_48);
  if ((unit_type_array_scenery[bVar3].flags & 5) != 0) {
    *(short *)&object->field_0x86 = unit_type_array_scenery[bVar3].growth;
    take_timber(object,(int)unit_type_array_scenery[bVar3].wood,-1);
  }
  if ((unit_type_array_scenery[bVar3].flags & 0x100) != 0) {
    object->flags2 = object->flags2 | 0x40;
    refresh_scenery_shadow(object);
  }
  if (((unit_type_array_scenery[bVar3].flags & 0x20000) != 0) && (((byte)level_flags & 4) != 0)) {
    PART(local_48,0,2) = CONCAT11((char)(object->y >> 8),(char)(*pos >> 8)) & 0xfefe;
    PART(local_4a,0,1) = (char)(ushort)local_48;
    cVar6 = (char)local_4a;
    PART(local_4a,1,1) = (char)((ushort)local_48 >> 8);
    cVar13 = PART(local_4a,1,1);
    PART(local_4a,1,1) = PART(local_4a,1,1) + '\x02';
    local_4a = CONCAT11(PART(local_4a,1,1),(char)local_4a + -2);
    PART(frame_44.local_44,0,2) = local_4a;
    local_4a = CONCAT11(PART(local_4a,1,1),cVar6);
    uVar7 = local_4a;
    frame_44.local_3c = local_4a;
    cVar1 = cVar6 + '\x02';
    local_4a = CONCAT11(PART(local_4a,1,1),cVar1);
    uVar8 = local_4a;
    frame_44.local_34 = local_4a;
    local_4a = CONCAT11(cVar13,cVar1);
    uVar9 = local_4a;
    frame_44.local_2c = local_4a;
    cVar2 = cVar13 + -2;
    local_4a = CONCAT11(cVar2,cVar1);
    uVar10 = local_4a;
    frame_44.local_24 = local_4a;
    local_4a = CONCAT11(cVar2,cVar6);
    uVar11 = local_4a;
    frame_44.local_1c = local_4a;
    local_4a = CONCAT11(cVar2,cVar6 + -2);
    uVar12 = local_4a;
    frame_44.local_14 = local_4a;
    local_4a = CONCAT11(cVar13,cVar6 + -2);
    frame_44.local_c = local_4a;
    frame_44.local_4 = (ushort)local_48;
    frame_44.local_40 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
    frame_44.local_38 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
    frame_44.local_30 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
    frame_44.local_28 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
    frame_44.local_20 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
    frame_44.local_18 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
    frame_44.local_10 = ((local_4a & 0xfe) * 2 | local_4a & 0xfe00) * 4 + 0x8a03e4;
    puVar15 = &frame_44.local_44;
    puVar14 = (undefined4 *)(((ushort)local_48 & 0xfe) * 2 | (ushort)local_48 & 0xfe00);
    frame_44.local_8 = (int)puVar14 * 4 + 0x8a03e4;
    do {
      uVar5 = *(undefined2 *)puVar15;
      puVar15 = puVar15 + 2;
      reveal_cells(2,CONCAT22((short)((uint)puVar14 >> 0x10),uVar5));
      puVar14 = &param_1;
    } while (puVar15 < puVar14);
  }
  object->flags2 = object->flags2 | 4;
  scenery_ground_changed(object);
  return;
}
