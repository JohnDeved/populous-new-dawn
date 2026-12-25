#include "../original.h"

// 0043c340
/* Find a reachable place at a stone head: 1 free, 2 possibly taken, 0 none */

char find_worship_place(T_object *head,T_person *person,uint *place,uint *index)

{
  ushort uVar1;
  undefined2 uVar2;
  undefined2 uVar5;
  undefined4 uVar3;
  T_person *ppVar4;
  bool bVar6;
  short sVar7;
  ushort uVar8;
  short sVar9;
  ushort uVar10;
  char local_2f;
  undefined2 local_2e;
  byte local_2c;
  undefined1 local_2b;
  undefined4 local_28;
  short local_24;
  ushort uStack_22;
  undefined4 local_20;
  short local_1c;
  short local_1a;
  uint local_18;
  int local_14;
  int local_10;
  undefined8 local_c;
  uint local_4;

  *index = 0;
  local_2f = '\0';
  worship_approach_point(head,(T_position *)&local_c);
  local_2c = PART(local_c,1,1);
  PART(local_28,0,1) = (undefined1)(person->x >> 8);
  PART(local_28,1,1) = (undefined1)(person->y >> 8);
  local_2b = PART(local_c,3,1);
  correct_route_endpoints(person,&local_28,&local_2c);
  sVar7 = build_person_route(person,(ushort *)&local_28,&local_2c,0);
  if (sVar7 != 0) {
    uVar2 = head->x;
    uVar5 = head->y;
    (*(uint32_t *)&local_24) = CONCAT22((uVar5 & 0xfe00) + 0x100,(uVar2 & 0xfe00) + 0x100);
    local_10 = 0;
    local_14 = 0;
    uVar1 = head->angle;
    uVar10 = (ushort)local_20;
    do {
      if (local_14 != 0) goto LAB_0043c5ae;
      local_18 = (uint)head->reaction_timer;
      sVar7 = local_1c;
      if (head->reaction_timer < 0x32) {
        do {
          local_1c = sVar7;
          if (local_14 != 0) break;
          uVar3 = *(undefined4 *)((uint8_t *)&DAT_00974048 + local_18 * 4);
          PART(local_c,6,2) = (short)((uint)uVar3 >> 0x10);
          PART(local_c,4,2) = (short)uVar3;
          switch((short)((int)((int)(short)uVar1 + ((int)(short)uVar1 >> 0x1f & 0x1ffU)) >> 9)) {
          case 0:
            local_1a = PART(local_c,6,2);
            sVar7 = PART(local_c,4,2);
            break;
          case 1:
            local_1a = -PART(local_c,4,2);
            sVar7 = PART(local_c,6,2);
            break;
          case 2:
            local_1a = -PART(local_c,6,2);
            sVar7 = -PART(local_c,4,2);
            break;
          case 3:
            sVar7 = -PART(local_c,6,2);
            local_1a = PART(local_c,4,2);
          }
          uVar10 = local_24 + sVar7;
          uVar8 = local_1a + uStack_22;
          local_20 = CONCAT22(uVar8,(ushort)local_20);
          local_2c = (byte)(uVar10 >> 8);
          local_2b = (undefined1)(uVar8 >> 8);
          if (local_10 == 0) {
            bVar6 = false;
            local_2e = CONCAT11(local_2b,local_2c);
            for (ppVar4 = (T_person *)
                          object_by_id
                          [(short)(&game_state.cells[0].first_object)
                                  [((local_2e & 0xfe) * 2 | local_2e & 0xfe00) * 2]];
                ppVar4 != (T_person *)0x0; ppVar4 = (T_person *)object_by_id[ppVar4->cell_next]) {
              if ((((ppVar4->class == 1) && (ppVar4->speed == 0)) && (ppVar4 != person)) &&
                 ((ppVar4->x == uVar10 && (ppVar4->y == uVar8)))) {
                bVar6 = true;
                break;
              }
            }
            if (!bVar6) goto LAB_0043c527;
          }
          else {
LAB_0043c527:
            PART(local_28,0,1) = (undefined1)(person->x >> 8);
            PART(local_28,1,1) = (undefined1)(person->y >> 8);
            PART(local_c,4,4) = uVar3;
            correct_route_endpoints(person,&local_28,&local_2c);
            sVar9 = build_person_route(person,(ushort *)&local_28,&local_2c,0);
            if (sVar9 == 0) {
              person->flags4 = person->flags4 & 0xefffffff;
            }
            else {
              local_14 = 1;
              local_4 = local_18;
            }
          }
          local_18 = local_18 + 1;
          local_1c = sVar7;
        } while ((int)local_18 < 0x32);
      }
      local_10 = local_10 + 1;
    } while (local_10 < 2);
    if (local_14 != 0) {
LAB_0043c5ae:
      local_20 = CONCAT22(PART(local_20,2,2),uVar10);
      *index = local_4;
      *place = local_20;
      local_2f = (1 < local_10) + '\x01';
    }
  }
  return local_2f;
}
