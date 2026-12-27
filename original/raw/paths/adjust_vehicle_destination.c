#include "../original.h"

// 004ec3f0
/* Move a vehicle's destination to a nearby free, unreserved cell and reserve it */

void adjust_vehicle_destination(T_person *person,short *param_2)

{
  ushort uVar1;
  T_object *poVar2;
  ushort uVar3;
  bool bVar4;
  undefined1 uVar5;
  undefined1 uVar6;
  char cVar7;
  byte bVar8;
  byte bVar9;
  byte (*pabVar10) [3];
  byte bVar11;
  byte bVar12;
  int iVar13;
  int iVar14;
  char local_10;
  char cStack_f;
  undefined1 uStack_c;
  undefined1 uStack_b;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  if (person->vehicle != 0) {
    poVar2 = object_by_id[person->vehicle];
    uStack_c = SUB41(poVar2,0);
    uStack_b = (undefined1)((uint)poVar2 >> 8);
    uVar1 = unit_type_array_vehicle[poVar2->model].flags;
    uVar5 = (undefined1)((ushort)*param_2 >> 8);
    uVar6 = (undefined1)((ushort)param_2[1] >> 8);
    uVar3 = CONCAT11(uVar6,uVar5) & 0xfefe;
    if ((uVar1 & 1) == 0) {
      bVar11 = terrain_categories
               [(&game_state.cells[0].category)
                [((uVar3 & 0xfe) * 2 | (CONCAT11(uVar6,uVar5) & 0xfefe) & 0xfe00) * 4] & 0xf].kind &
               2;
    }
    else {
      bVar11 = 1;
    }
    if ((bVar11 != 0) && (bVar11 = start_cell_search('\x02',0,0,0x20), bVar11 != 0)) {
      iVar14 = (int)(short)game_state.landing_reservation_count;
      do {
        do {
          cVar7 = next_search_cell(bVar11,&frame_8.local_8,&frame_8.local_4);
          if (cVar7 == '\0') goto LAB_004ec61d;
          local_10 = (char)uVar3;
          bVar8 = (char)frame_8.local_8 * '\x02' + local_10;
          cStack_f = (char)(uVar3 >> 8);
          bVar9 = (char)frame_8.local_4 * '\x02' + cStack_f;
          if ((uVar1 & 1) == 0) {
            bVar12 = terrain_categories
                     [(&game_state.cells[0].category)
                      [((CONCAT11(bVar9,bVar8) & 0xfe) * 2 | CONCAT11(bVar9,bVar8) & 0xfe00) * 4] &
                      0xf].kind & 2;
          }
          else {
            bVar12 = 1;
          }
        } while ((bVar12 == 0) ||
                (cVar7 = vehicle_cell_free(CONCAT13(uStack_b,CONCAT12(uStack_c,CONCAT11(bVar9,bVar8)
                                                                     )),poVar2), cVar7 == '\0'));
        iVar13 = 0;
        pabVar10 = game_state.landing_reservations;
        bVar4 = false;
        if (0 < iVar14) {
          do {
            if (((*pabVar10)[2] != 0) &&
               (iVar13 = iVar13 + 1, *(ushort *)*pabVar10 == CONCAT11(bVar9,bVar8))) {
              bVar4 = true;
              break;
            }
            pabVar10 = pabVar10 + 1;
          } while (iVar13 < iVar14);
        }
      } while (bVar4);
      *param_2 = (bVar8 + 1) * 0x100;
      param_2[1] = (bVar9 + 1) * 0x100;
      if (iVar14 < 0x10) {
        iVar14 = 0;
        pabVar10 = game_state.landing_reservations;
        do {
          if ((*pabVar10)[2] == 0) {
            game_state.landing_reservation_count = game_state.landing_reservation_count + 1;
            (*pabVar10)[2] = 1;
            *(ushort *)*pabVar10 = CONCAT11(bVar9,bVar8);
            break;
          }
          iVar14 = iVar14 + 1;
          pabVar10 = pabVar10 + 1;
        } while (iVar14 < 0x10);
      }
LAB_004ec61d:
      end_cell_search(bVar11);
    }
  }
  return;
}
