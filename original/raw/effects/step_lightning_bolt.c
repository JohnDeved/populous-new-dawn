#include "../original.h"

// 00511ae0
/* WARNING: Removing unreachable block (ram,0x00511ca7) */
/* WARNING: Removing unreachable block (ram,0x00511cb1) */
/* Burn and blast the target cell on the first turn; draw a new bolt for three */

void step_lightning_bolt(T_object *object)

{
  byte bVar1;
  T_building *building;
  bool bVar2;
  short sVar3;
  ushort uVar4;
  short sVar5;
  uint uVar6;
  T_scenery *scenery;
  T_object *poVar7;
  int iVar8;
  int iVar9;
  uint uVar10;
  int iVar11;
  int iVar12;
  T_position *ppVar13;
  uint uVar14;
  byte *pbVar15;
  ushort local_42;
  int local_40;
  int local_30;
  int local_28;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; T_position local_8; char tail[2]; } frame_10;

  sVar3 = *(short *)&object->field_0x6c + 1;
  uVar14 = *(uint *)&object->field_0x72;
  *(short *)&object->field_0x6c = sVar3;
  bVar2 = false;
  if (sVar3 == 1) {
    frame_10.local_10.x = object->turn_to_x;
    frame_10.local_10.y = object->turn_to_y;
    frame_10.local_10.height = *(short *)&object->field_0x5b;
    local_42 = CONCAT11((char)(frame_10.local_10.y >> 8),(char)(frame_10.local_10.x >> 8)) & 0xfefe;
    uVar6 = (local_42 & 0xfe) * 2 | local_42 & 0xfe00;
    building = (T_building *)object_by_id[(&game_state.cells[0].building)[uVar6 * 2] & 0x3ff];
    if ((building != (T_building *)0x0) && (building->class == 2)) {
      ignite_building(building,object->tribe);
    }
    for (poVar7 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar6 * 2]];
        poVar7 != (T_object *)0x0; poVar7 = object_by_id[poVar7->cell_next]) {
      if (((poVar7->class == 5) && ((poVar7->field_0x90 & 4) == 0)) &&
         ((scenery_types[poVar7->model].flags & 0x20) != 0)) {
        bVar2 = true;
        ignite_scenery(poVar7,'\0',0);
      }
    }
    if ((!bVar2) &&
       (scenery = (T_scenery *)create_object(5,10,object->tribe,&frame_10.local_10), scenery != (T_scenery *)0x0)
       ) {
      set_fire_lifetime(scenery,0x18);
    }
    poVar7 = create_object(7,1,object->tribe,&frame_10.local_10);
    if (poVar7 != (T_object *)0x0) {
      *(undefined4 *)&poVar7->field_0x68 = 3;
      *(undefined2 *)&poVar7->field_0x70 = 2;
      *(undefined2 *)&poVar7->field_0x72 = 5;
      *(undefined2 *)&poVar7->draw_stage = 0x62;
      *(undefined2 *)&poVar7->field_0x74 = 0x8c;
      poVar7->field_0x7b = 1;
      poVar7->field_0x7d = 1;
      *(undefined2 *)&poVar7->field_0x76 = 2;
      *(int *)&poVar7->field_0x6c = (int)*(short *)&poVar7->field_0x72 << 8;
    }
  }
  iVar8 = calc_point_height(object->x,object->y);
  local_30 = 0;
  iVar9 = (int)(0x400 / (longlong)(int)((byte)object->field_0x76 - 1));
  uVar6 = (uint)(ushort)(object->turn_to_x - object->x);
  uVar10 = (uint)(ushort)(object->turn_to_y - object->y);
  if (0x7fff < uVar6) {
    uVar6 = uVar6 - 0x10000;
  }
  if (0x7fff < uVar10) {
    uVar10 = uVar10 - 0x10000;
  }
  uVar4 = calc_angle(uVar6,-uVar10);
  iVar11 = calc_distance_toroidal((short *)&object->x,(short *)&object->turn_to_x);
  bVar1 = object->field_0x76;
  local_40 = 0;
  if (object->field_0x76 != '\0') {
    sVar3 = 0;
    local_28 = 0;
    ppVar13 = (T_position *)&object->draw_stage;
    do {
      iVar12 = ((int)(local_28 + (local_28 >> 0x1f & 0x3ffU)) >> 10) + 200;
      if (local_40 == 0) {
        uVar14 = uVar14 * 0x24a1 + 0x24df;
        uVar6 = uVar14 >> 0xd | uVar14 * 0x80000;
        uVar14 = uVar6;
      }
      else {
        uVar6 = game_state.random * 0x24a1 + 0x24df;
        uVar6 = uVar6 >> 0xd | uVar6 * 0x80000;
        game_state.random = uVar6;
      }
      ppVar13->x = object->x;
      ppVar13->y = object->y;
      move_by_angle(ppVar13,uVar4 & 0x7ff,sVar3);
      local_40 = local_40 + 1;
      ppVar13->x = ppVar13->x +
                   (short)((uint)(*(int *)(cosine_table + (uVar6 & 0x7ff) * 4) * iVar12) >> 0x10);
      local_28 = local_28 + iVar9 * -200;
      ppVar13->y = ppVar13->y +
                   (short)((uint)(*(int *)(sine_table + (uVar6 & 0x7ff) * 4) * iVar12) >> 0x10);
      sVar5 = (short)iVar8 - (short)local_30;
      local_30 = local_30 + iVar9;
      ppVar13->height = sVar5 + 0x400;
      sVar3 = sVar3 + (short)(iVar11 / (int)(bVar1 - 1));
      ppVar13 = ppVar13 + 1;
    } while (local_40 < (int)(uint)(byte)object->field_0x76);
  }
  pbVar15 = &object->draw_stage;
  iVar8 = 0;
  *(undefined4 *)pbVar15 = *(undefined4 *)&object->x;
  *(short *)&object->field_0x7c = object->height;
  if ((byte)object->field_0x76 != 1 && -1 < (int)((byte)object->field_0x76 - 1)) {
    do {
      frame_10.local_8.x = *(ushort *)pbVar15;
      frame_10.local_8.height = *(short *)(pbVar15 + 4);
      frame_10.local_8.y = *(ushort *)(pbVar15 + 2);
      poVar7 = create_object(7,0x2a,object->tribe,&frame_10.local_8);
      if (poVar7 != (T_object *)0x0) {
        poVar7->push_x = *(short *)(pbVar15 + 6) - *(short *)pbVar15;
        poVar7->push_y = *(short *)(pbVar15 + 8) - *(short *)(pbVar15 + 2);
        poVar7->push_height = *(short *)(pbVar15 + 10) - *(short *)(pbVar15 + 4);
      }
      pbVar15 = pbVar15 + 6;
      iVar8 = iVar8 + 1;
    } while (iVar8 < (int)((byte)object->field_0x76 - 1));
  }
  if (2 < *(short *)&object->field_0x6c) {
    remove_object(object);
  }
  return;
}
