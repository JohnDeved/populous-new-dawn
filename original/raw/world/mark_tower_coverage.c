#include "../original.h"

// 00502090
/* Mark the cells seen by manned towers of the given tribes, with extra marks for towers holding a
   Spy or a Warrior */

void mark_tower_coverage(byte update_tribes_flags)

{
  byte *pbVar1;
  T_building *building;
  T_object *poVar2;
  byte bVar3;
  byte bVar4;
  byte bVar5;
  byte bVar6;
  char cVar7;
  int iVar8;
  uint uVar9;
  T_object *poVar10;
  int iVar11;
  ushort *puVar12;
  byte local_24;
  byte local_23;
  ushort local_22;
  char local_20;
  char cStack_1f;
  undefined2 local_1e;
  int local_1c;
  struct __attribute__((packed)) { uint local_14; uint local_10; T_building ** local_c; uint local_8; byte local_4; char tail[3]; } frame_14;

  iVar11 = 0x8a03e4;
  iVar8 = 0x4000;
  do {
    *(byte *)(iVar11 + 0xb) = *(byte *)(iVar11 + 0xb) & ~(update_tribes_flags << 4);
    *(byte *)(iVar11 + 0xf) = *(byte *)(iVar11 + 0xf) & ~update_tribes_flags;
    *(byte *)(iVar11 + 0xc) = *(byte *)(iVar11 + 0xc) & ~(update_tribes_flags << 4);
    iVar11 = iVar11 + 0x10;
    iVar8 = iVar8 + -1;
  } while (iVar8 != 0);
  local_1c = 0;
  if (game_state.tribe_count != 0) {
    frame_14.local_c = &game_state.tribes[0].buildings;
    frame_14.local_8 = (uint)update_tribes_flags;
    do {
      if ((frame_14.local_8 & 1 << ((byte)local_1c & 0x1f)) != 0) {
        bVar5 = '\x01' << ((byte)local_1c + 4 & 0x1f);
        for (building = *frame_14.local_c; building != (T_building *)0x0;
            building = (T_building *)building->next_in_list) {
          if (((building->model == 4) && (building->inside != 0)) &&
             (iVar8 = tower_view_radius(building), iVar8 != 0)) {
            local_24 = 0;
            local_23 = 0;
            if ((building->inside != 0) && (unit_type_array_building[4].slots != 0)) {
              puVar12 = building->occupants;
              uVar9 = (uint)unit_type_array_building[4].slots;
              do {
                poVar10 = (T_object *)0x0;
                if (((*puVar12 != 0) && (poVar2 = object_by_id[*puVar12], (poVar2->flags2 & 1) == 0)
                    ) && (poVar2->class != 0)) {
                  poVar10 = poVar2;
                }
                bVar6 = local_24;
                if (((poVar10 != (T_object *)0x0) &&
                    (bVar6 = '\x01' << ((byte)local_1c & 0x1f), poVar10->model != 5)) &&
                   (bVar6 = local_24, poVar10->model == 3)) {
                  local_23 = bVar5;
                }
                local_24 = bVar6;
                puVar12 = puVar12 + 1;
                uVar9 = uVar9 - 1;
              } while (uVar9 != 0);
            }
            bVar6 = start_cell_search('\x02',0,0,(byte)iVar8);
            if (bVar6 != 0) {
              local_22 = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8)) & 0xfefe;
              cVar7 = next_search_cell(bVar6,&frame_14.local_10,&frame_14.local_14);
              bVar4 = bVar5;
              bVar3 = frame_14.local_4;
              while (frame_14.local_4 = bVar4, cVar7 != '\0') {
                local_20 = (char)local_22;
                cStack_1f = (char)(local_22 >> 8);
                local_1e = CONCAT11((char)frame_14.local_14 * '\x02' + cStack_1f,
                                    (char)frame_14.local_10 * '\x02' + local_20);
                uVar9 = (local_1e & 0xfe) * 2 | local_1e & 0xfe00;
                pbVar1 = &game_state.cells[0].site_and_towers + uVar9 * 4;
                *pbVar1 = *pbVar1 | frame_14.local_4;
                iVar8 = uVar9 * 4;
                pbVar1 = &game_state.cells[0].territory + iVar8;
                *pbVar1 = *pbVar1 | local_24;
                pbVar1 = &game_state.cells[0].category + iVar8;
                *pbVar1 = *pbVar1 | local_23;
                cVar7 = next_search_cell(bVar6,&frame_14.local_10,&frame_14.local_14);
                bVar4 = frame_14.local_4;
                bVar3 = frame_14.local_4;
              }
              frame_14.local_4 = bVar3;
              end_cell_search(bVar6);
            }
          }
        }
      }
      local_1c = local_1c + 1;
      frame_14.local_c = (T_building **)((int)frame_14.local_c + 0xc65);
    } while (local_1c < (int)(uint)game_state.tribe_count);
  }
  return;
}
