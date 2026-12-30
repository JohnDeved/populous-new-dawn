#include "../original.h"

// 004d5120
/* WARNING: Removing unreachable block (ram,0x004d52af) */
/* Search outward from the anchor for a free resting place and take it. */

byte find_resting_slot(T_person *person)

{
  short sVar1;
  T_person *ppVar2;
  bool bVar3;
  byte bVar4;
  char cVar5;
  byte bVar6;
  undefined3 extraout_var;
  uint uVar7;
  int iVar8;
  undefined3 extraout_var_00;
  undefined3 uVar9;
  uint uVar10;
  char local_25;
  undefined4 local_24;
  undefined2 local_1e;
  byte local_1a;
  undefined2 local_18;
  struct __attribute__((packed)) { short local_14; short local_12; undefined4 local_10; uint local_c; uint local_8; uint local_4; } frame_14;

  local_25 = '\0';
  bVar4 = start_cell_search('\x02',person->heading,0,0x10);
  frame_14.local_c = (uint)bVar4;
  uVar9 = extraout_var;
  if (frame_14.local_c != 0) {
    PART(frame_14.local_10,0,2) = person->anchor_x;
    PART(frame_14.local_10,2,2) = person->anchor_y;
    local_18 = CONCAT11((char)((ushort)PART(frame_14.local_10,2,2) >> 8),
                        (char)((ushort)(undefined2)frame_14.local_10 >> 8));
    uVar7 = (local_18 & 0xfe) * 2 | local_18 & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar7 * 4 + 1) & 2) != 0) {
      building_outside_point
                ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar7 * 2] & 0x3ff],
                 (short *)&frame_14.local_10);
    }
    local_24 = (uint)(CONCAT11((char)((uint)frame_14.local_10 >> 0x18),(char)((uint)frame_14.local_10 >> 8)) & 0xfefe)
               << 0x10;
    do {
      cVar5 = next_search_cell((byte)frame_14.local_c,&frame_14.local_8,&frame_14.local_4);
      if (cVar5 == '\0') break;
      bVar4 = (char)frame_14.local_8 * '\x02' + PART(local_24,2,1);
      bVar6 = (char)frame_14.local_4 * '\x02' + PART(local_24,3,1);
      local_1e = CONCAT11(bVar6,bVar4);
      uVar7 = (local_1e & 0xfe) * 2 | local_1e & 0xfe00;
      local_1a = local_1a & 0xf;
      cVar5 = resting_cell_available((T_cell *)(&game_state.cells[0].flags + uVar7));
      if (cVar5 != '\0') {
        uVar10 = 1;
        do {
          bVar3 = false;
          local_1a = local_1a ^ ((byte)uVar10 ^ local_1a) & 0xf;
          frame_14.local_14 = (bVar4 + 1) * 0x100 + resting_circles[6][(uint)local_1a * 2];
          frame_14.local_12 = (bVar6 + 1) * 0x100 + (resting_circles[6] + (uint)local_1a * 2)[1];
          local_24 = CONCAT31(((B3 *)((uint8_t *)&(local_24) + 1))->v,(char)((ushort)frame_14.local_14 >> 8)) & 0xfffffffe;
          local_24 = CONCAT22(PART(local_24,2,2),
                              CONCAT11((char)((ushort)frame_14.local_12 >> 8),(undefined1)local_24)) &
                     0xfffffeff;
          sVar1 = *(short *)&movement_types[person->physics].field_0x10;
          iVar8 = terrain_cell_height_range(local_24);
          if ((iVar8 <= sVar1) && (cVar5 = terrain_supports_person(&frame_14.local_14), cVar5 != '\0')) {
            bVar3 = true;
          }
          if (bVar3) {
            iVar8 = 1;
            local_25 = '\x01';
            for (ppVar2 = (T_person *)
                          object_by_id[(short)(&game_state.cells[0].first_object)[uVar7 * 2]];
                ppVar2 != (T_person *)0x0; ppVar2 = (T_person *)object_by_id[ppVar2->cell_next]) {
              if ((((ppVar2->class == 1) && (person != ppVar2)) && ((ppVar2->assignment & 1) != 0))
                 && ((ppVar2->resting_cell == local_1e &&
                     (iVar8 = iVar8 + 1, (ppVar2->resting_slot & 0xf) == uVar10)))) {
                local_25 = '\0';
                break;
              }
            }
            if (local_25 != '\0') {
              bVar4 = ((byte)uVar10 ^ person->resting_slot) & 0xf ^ person->resting_slot;
              person->resting_slot = bVar4;
              person->resting_slot = bVar4 & 0xf ^ (iVar8 == 1) << 4;
              person->resting_cell = local_1e;
              break;
            }
          }
          uVar10 = uVar10 + 1;
        } while ((int)uVar10 < 7);
      }
    } while (local_25 == '\0');
    end_cell_search((byte)frame_14.local_c);
    uVar9 = extraout_var_00;
  }
  return CONCAT31(uVar9,local_25);
}
