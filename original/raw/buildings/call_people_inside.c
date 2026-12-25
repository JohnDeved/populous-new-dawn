#include "../original.h"

// 004055f0
/* Every 16 turns order one idle person near the door into a hut or a computer tower */

void call_people_inside(T_building *building)

{
  char cVar1;
  char cVar2;
  sbyte sVar3;
  ushort uVar4;
  T_person *ppVar5;
  bool bVar6;
  char cVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  ushort uVar12;
  ushort uVar13;
  char cVar14;
  int iVar15;
  uint uVar16;
  T_position *ppVar17;
  undefined2 local_4e;
  ushort local_4c;
  ushort local_4a;
  T_position local_48;
  int local_40;
  ushort local_3c;
  int local_38;
  ushort local_34;
  int local_30;
  ushort local_2c;
  int local_28;
  ushort local_24;
  int local_20;
  ushort local_1c;
  int local_18;
  ushort local_14;
  int local_10;
  ushort local_c;
  int local_8;
  ushort local_4;

  bVar6 = false;
  if (((int)building->inside + (int)building->entering <
       (int)(uint)unit_type_array_building[building->model].slots) &&
     ((building->flags3 & 0x40) == 0)) {
    bVar6 = true;
  }
  if (((byte)game_state.game_flags & 8) != 0) {
    bVar6 = false;
  }
  if (building->model == 4) {
    if (((bVar6) && ((building->counter & 0xf) == 0)) &&
       (game_state.tribes[building->tribe].player_type == 1)) {
      sVar3 = objs0_mem[(short)building->sprite].shapes
              [(short)((int)((int)(short)building->angle +
                            ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
      local_4c = building->anchor_x + (ushort)shapes[sVar3].origin_x * -0x100 +
                 shapes[sVar3].outside_x * 0x40;
      local_4a = building->anchor_y + (ushort)shapes[sVar3].origin_y * -0x100 +
                 shapes[sVar3].outside_y * 0x40;
      local_48.x = CONCAT11((char)(local_4a >> 8),(char)(local_4c >> 8));
      bVar6 = false;
      uVar16 = (local_48.x & 0xfe) * 2 | local_48.x & 0xfe00;
      PART(local_48,0,4) = uVar16 * 4 + 0x8a03e4;
      uVar4 = (&game_state.cells[0].first_object)[uVar16 * 2];
      if (uVar4 != 0) {
        ppVar5 = (T_person *)object_by_id[(short)uVar4];
        while ((ppVar5 != (T_person *)0x0 && (!bVar6))) {
          bVar6 = false;
          if ((((ppVar5->class == 1) && ((ppVar5->model != 2 && (ppVar5->tribe == building->tribe)))
               ) && ((ppVar5->flags2 & 0x800000) == 0)) &&
             ((((ppVar5->vehicle == 0 && (iVar15 = is_person_available(ppVar5), iVar15 != 0)) &&
               (ppVar5->speed == 0)) &&
              ((0x10 < ppVar5->idle_turns &&
               (iVar15 = order_enter_building(ppVar5,(int)building), iVar15 != 0)))))) {
            bVar6 = true;
          }
          ppVar5 = (T_person *)object_by_id[ppVar5->cell_next];
        }
      }
    }
  }
  else if ((bVar6) && ((building->counter & 0xf) == 0)) {
    if (building->class == 9) {
      building_plan_outside_point(building,&local_4c);
    }
    else {
      sVar3 = objs0_mem[(short)building->sprite].shapes
              [(short)((int)((int)(short)building->angle +
                            ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
      local_4c = building->anchor_x + (ushort)shapes[sVar3].origin_x * -0x100 +
                 shapes[sVar3].outside_x * 0x40;
      local_4a = building->anchor_y + (ushort)shapes[sVar3].origin_y * -0x100 +
                 shapes[sVar3].outside_y * 0x40;
    }
    local_48.x = local_4c;
    local_48.y = local_4a;
    local_48.height = 0;
    move_by_angle(&local_48,building->angle + 0x200 & 0x7ff,0x200);
    local_4c = local_48.x;
    local_4a = local_48.y;
    local_4e = CONCAT11((char)(local_48.y >> 8),(char)(local_48.x >> 8)) & 0xfefe;
    local_4 = local_4e;
    cVar7 = (char)local_4e;
    cVar14 = PART(local_4e,1,1);
    PART(local_4e,1,1) = PART(local_4e,1,1) + '\x02';
    local_4e = CONCAT11(PART(local_4e,1,1),(char)local_4e + -2);
    uVar4 = local_4e;
    local_48.height = local_4e;
    local_4e = CONCAT11(PART(local_4e,1,1),cVar7);
    uVar8 = local_4e;
    local_3c = local_4e;
    cVar1 = cVar7 + '\x02';
    local_4e = CONCAT11(PART(local_4e,1,1),cVar1);
    uVar9 = local_4e;
    local_34 = local_4e;
    local_4e = CONCAT11(cVar14,cVar1);
    uVar10 = local_4e;
    local_2c = local_4e;
    cVar2 = cVar14 + -2;
    local_4e = CONCAT11(cVar2,cVar1);
    uVar11 = local_4e;
    local_24 = local_4e;
    local_4e = CONCAT11(cVar2,cVar7);
    uVar12 = local_4e;
    local_1c = local_4e;
    local_4e = CONCAT11(cVar2,cVar7 + -2);
    uVar13 = local_4e;
    local_14 = local_4e;
    local_4e = CONCAT11(cVar14,cVar7 + -2);
    local_c = local_4e;
    PART(local_48,0,4) = ((uVar4 & 0xfe) * 2 | uVar4 & 0xfe00) * 4 + 0x8a03e4;
    local_40 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
    local_38 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
    local_30 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
    local_28 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
    local_20 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
    local_18 = ((uVar13 & 0xfe) * 2 | uVar13 & 0xfe00) * 4 + 0x8a03e4;
    local_10 = ((local_4e & 0xfe) * 2 | local_4e & 0xfe00) * 4 + 0x8a03e4;
    bVar6 = false;
    ppVar17 = &local_48;
    local_8 = ((local_4 & 0xfe) * 2 | local_4 & 0xfe00) * 4 + 0x8a03e4;
    do {
      if (bVar6) break;
      ppVar5 = (T_person *)object_by_id[*(short *)(*(int *)ppVar17 + 6)];
      while ((ppVar5 != (T_person *)0x0 && (!bVar6))) {
        if ((((ppVar5->class == 1) &&
             (((ppVar5->tribe == building->tribe && (ppVar5->model == 2)) &&
              ((ppVar5->flags2 & 0x800000) == 0)))) &&
            (((ppVar5->vehicle == 0 && (iVar15 = is_person_available(ppVar5), iVar15 != 0)) &&
             (ppVar5->speed == 0)))) &&
           ((0x10 < ppVar5->idle_turns &&
            (iVar15 = order_enter_building(ppVar5,(int)building), iVar15 != 0)))) {
          bVar6 = true;
        }
        ppVar5 = (T_person *)object_by_id[ppVar5->cell_next];
      }
      ppVar17 = (T_position *)&ppVar17[1].y;
    } while (ppVar17 < &stack0x00000000);
    building->last_activity = game_state.turn;
    return;
  }
  return;
}
