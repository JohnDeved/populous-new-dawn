#include "../original.h"

// 00465c50
/* Test whether somebody nearby has a route through this boat's cell, or any balloon route for a
   balloon */

undefined1 passenger_coming(T_vehicle *vehicle)

{
  byte bVar1;
  T_object *poVar2;
  ushort uVar3;
  byte index;
  char cVar4;
  byte bVar5;
  int iVar6;
  uint uVar7;
  int iVar8;
  byte *pbVar9;
  byte local_13;
  undefined1 local_11;
  undefined2 local_10;
  byte local_e;
  byte bStack_d;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  local_11 = 0;
  bVar1 = vehicle->passenger_count;
  if ((char)bVar1 < unit_type_array_vehicle[vehicle->model].seats) {
    if (bVar1 != 0) {
      local_13 = object_by_id[vehicle->seats[0]]->tribe;
    }
    index = start_cell_search('\x02',0,0,6);
    if (index != 0) {
      local_10 = CONCAT11((char)(vehicle->y >> 8),(char)(vehicle->x >> 8)) & 0xfefe;
      uVar3 = local_10;
      cVar4 = next_search_cell(index,&frame_8.local_4,&frame_8.local_8);
      while (cVar4 != '\0') {
        local_e = (byte)uVar3;
        bStack_d = (byte)(uVar3 >> 8);
        local_10 = CONCAT11((char)frame_8.local_8 * '\x02' + bStack_d,(char)frame_8.local_4 * '\x02' + local_e);
        uVar7 = (local_10 & 0xfe) * 2 | local_10 & 0xfe00;
        if ((terrain_categories[(&game_state.cells[0].category)[uVar7 * 4] & 0xf].kind & 2) == 0) {
          for (poVar2 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar7 * 2]];
              poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
            if (bVar1 != 0) {
              if (((local_13 == 0xff) || (bVar5 = poVar2->tribe, bVar5 == 0xff)) ||
                 (bVar5 == local_13)) {
                bVar5 = 1;
              }
              else {
                bVar5 = game_state.alliances[(char)local_13] & '\x01' << (bVar5 & 0x1f);
              }
              if (bVar5 != 0) goto LAB_00465dbc;
            }
            else {
LAB_00465dbc:
              if (poVar2->route != 0) {
                iVar6 = (int)poVar2->route;
                if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
                  if ((game_state.routes[iVar6].flags & 1) != 0) {
                    iVar8 = (int)(char)poVar2->route_step;
                    pbVar9 = (byte *)(iVar6 * 0x6d + 0x955c35 + iVar8 * 4);
                    for (; iVar8 < (int)(uint)game_state.routes[iVar6].point_count;
                        iVar8 = iVar8 + 1) {
                      if (((*pbVar9 & 0xfe) == local_e) && ((pbVar9[1] & 0xfe) == bStack_d))
                      goto LAB_00465e77;
                      pbVar9 = pbVar9 + 4;
                    }
                  }
                }
                else if ((game_state.routes[iVar6].flags & 2) != 0) {
LAB_00465e77:
                  local_11 = 1;
                  goto LAB_00465e7c;
                }
              }
            }
          }
        }
        cVar4 = next_search_cell(index,&frame_8.local_4,&frame_8.local_8);
      }
LAB_00465e7c:
      end_cell_search(index);
    }
  }
  return local_11;
}
