#include "../original.h"

// 004f7aa0
/* Next spiral cells for a building task: place the plan at the first valid reachable one */

undefined4 search_building_site(T_tribe *tribe,ushort *param_2,uint param_3)

{
  sbyte sVar1;
  bool bVar2;
  char cVar3;
  undefined2 uVar4;
  ushort uVar5;
  short sVar6;
  int iVar7;
  T_person *person;
  int iVar8;
  int iVar9;
  byte bStack_14;
  byte bStack_13;
  byte bStack_12;
  byte bStack_11;
  byte bStack_10;
  byte bStack_f;
  undefined2 uStack_e;
  struct __attribute__((packed)) { char local_c; char local_b; char gap_8[2]; undefined4 local_8; char local_4; char local_3; char tail[2]; } frame_c;

  sVar1 = tribe->index;
  iVar8 = 0;
  if (param_2[1] < param_2[2]) {
    return 2;
  }
  person = tribe->people;
  if (person != (T_person *)0x0) {
    do {
      if ((person->vehicle == 0) || (bVar2 = true, (person->flags4 & 0x2000000) != 0)) {
        bVar2 = false;
      }
    } while ((bVar2) && (person = (T_person *)person->next_in_list, person != (T_person *)0x0));
    if (person != (T_person *)0x0) {
      uVar4 = computer_base_cell(tribe);
      bStack_10 = (byte)uVar4;
      bStack_f = (byte)((ushort)uVar4 >> 8);
      frame_c.local_4 = (bStack_10 & 0xfe) + 1;
      frame_c.local_3 = (bStack_f & 0xfe) + 1;
      if ((*(char *)((int)param_2 + 9) < '\r') || ('\x0e' < *(char *)((int)param_2 + 9))) {
        iVar9 = 0;
        if ((char)param_2[5] != '\0') {
          do {
            if (4 < iVar8) {
              return 0;
            }
            uVar5 = spiral_cell(*param_2,param_2[2],(char)param_2[8]);
            bStack_12 = (byte)uVar5;
            frame_c.local_8 = CONCAT22(PART(frame_c.local_8,2,2),uVar5);
            param_2[2] = param_2[2] + 1;
            iVar7 = is_on_build_side(tribe,*param_2,uVar5);
            if ((iVar7 != 0) &&
               (cVar3 = can_place_building(frame_c.local_8,*(undefined1 *)((int)param_2 + 9),param_3,
                                           CONCAT13(bStack_12,
                                                    CONCAT12(bStack_13,CONCAT11(bStack_14,sVar1)))),
               cVar3 != '\0')) {
              bStack_f = (byte)(uVar5 >> 8);
              iVar8 = iVar8 + 1;
              frame_c.local_c = (bStack_12 & 0xfe) + 1;
              frame_c.local_b = (bStack_f & 0xfe) + 1;
              sVar6 = build_corrected_route(person,(uint *)&frame_c.local_4,(uint *)&frame_c.local_c,0);
              if (sVar6 != 0) {
                apply_plan_to_ground
                          (frame_c.local_8,*(undefined1 *)((int)param_2 + 9),param_3,
                           CONCAT13(bStack_12,CONCAT12(bStack_13,CONCAT11(bStack_14,sVar1))),2);
                *param_2 = uVar5;
                return 1;
              }
              person->flags4 = person->flags4 & 0xefffffff;
            }
            iVar9 = iVar9 + 1;
          } while (iVar9 < (int)(uint)(byte)param_2[5]);
        }
      }
      else {
        bStack_10 = 0;
        bStack_f = 0;
        uStack_e = 0;
        if ((char)param_2[5] != '\0') {
          while (iVar8 < 5) {
            uVar5 = spiral_cell(*param_2,param_2[2],(char)param_2[8]);
            bStack_12 = (byte)uVar5;
            bStack_11 = (byte)(uVar5 >> 8);
            param_2[2] = param_2[2] + 1;
            frame_c.local_8 = CONCAT22(PART(frame_c.local_8,2,2),uVar5);
            iVar9 = is_on_build_side(tribe,*param_2,uVar5);
            if (iVar9 != 0) {
              iVar9 = 0;
              do {
                cVar3 = can_place_building(frame_c.local_8,*(undefined1 *)((int)param_2 + 9),iVar9,
                                           CONCAT13(bStack_12,
                                                    CONCAT12(bStack_13,CONCAT11(bStack_14,sVar1))));
                if ((cVar3 != '\0') &&
                   ((*(char *)((int)param_2 + 0xf) == '\0' ||
                    (iVar7 = is_dock_water_too_small
                                       (CONCAT13(bStack_f,CONCAT12(bStack_10,uVar5)),iVar9,
                                        (int)*(char *)((int)param_2 + 9)), iVar7 == 0)))) {
                  iVar8 = iVar8 + 1;
                  bStack_14 = bStack_12 & 0xfe;
                  frame_c.local_c = bStack_14 + 1;
                  bStack_13 = bStack_11 & 0xfe;
                  frame_c.local_b = bStack_13 + 1;
                  sVar6 = build_corrected_route(person,(uint *)&frame_c.local_4,(uint *)&frame_c.local_c,0);
                  if (sVar6 != 0) {
                    apply_plan_to_ground
                              (frame_c.local_8,CONCAT31((int3)(char)((ushort)sVar6 >> 8),
                                                *(undefined1 *)((int)param_2 + 9)),iVar9,
                               CONCAT13(bStack_12,CONCAT12(bStack_11,CONCAT11(bStack_12,sVar1))) &
                               0xfffefeff,2);
                    *param_2 = uVar5;
                    return 1;
                  }
                  person->flags4 = person->flags4 & 0xefffffff;
                  break;
                }
                iVar9 = iVar9 + 1;
              } while (iVar9 < 4);
            }
            iVar9 = CONCAT22(uStack_e,CONCAT11(bStack_f,bStack_10)) + 1;
            bStack_10 = (byte)iVar9;
            bStack_f = (byte)((uint)iVar9 >> 8);
            uStack_e = (undefined2)((uint)iVar9 >> 0x10);
            if ((int)(uint)(byte)param_2[5] <= iVar9) {
              return 0;
            }
          }
        }
      }
      return 0;
    }
  }
  return 2;
}
