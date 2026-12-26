#include "../original.h"

// 004d9bd0
/* After 255 idle turns: converted people walk home, Braves join a T_building site, people of a
   computer tribe enter a hut */

void find_idle_work(T_person *person)

{
  sbyte sVar1;
  ushort uVar2;
  ushort uVar3;
  T_object *poVar4;
  T_object *poVar5;
  T_building *pbVar6;
  bool bVar7;
  bool bVar8;
  char cVar9;
  byte bVar10;
  byte bVar11;
  int iVar12;
  T_object *poVar13;
  int iVar14;
  T_building *pbVar15;
  byte bStack_a;
  byte bStack_9;
  undefined1 local_8;
  undefined1 uStack_7;
  undefined2 uStack_6;
  uint local_4;

  bVar7 = false;
  bVar8 = false;
  if ((((((byte)game_state.game_flags & 0x20) == 0) && (person->model != 7)) &&
      ((person_state_types[person->state].flags & 2) != 0)) && (person->vehicle == 0)) {
    bVar7 = true;
  }
  if (((bVar7) && (0xff < person->idle_turns)) &&
     ((person->model != 5 || (game_state.tribes[person->tribe].player_type == 1)))) {
    if (((PART(load_level_flags,3,1) & 4) == 0) && ((person->flags4 & 0x40000) != 0)) {
      person->flags4 = person->flags4 & 0xfffbffff;
      cVar9 = find_home_for_convert((T_object *)person,(short *)&local_4);
      if (cVar9 != '\0') {
        bVar8 = true;
        person->flags3 = person->flags3 | 1;
        order_walk_to(person,&local_4);
      }
    }
    if (!bVar8) {
      if ((((byte)game_state.game_flags & 4) == 0) && (person->model == 2)) {
        sVar1 = person->tribe;
        local_8 = 0;
        uStack_7 = 0;
        uStack_6 = 0;
        iVar14 = (-(uint)(game_state.tribes[sVar1].player_type == 1) & 0x20) + 0x10;
        bVar10 = (byte)(person->x >> 8);
        bStack_a = bVar10 & 0xfe;
        bVar11 = (byte)(person->y >> 8);
        bStack_9 = bVar11 & 0xfe;
        for (poVar5 = objects_active; poVar5 != (T_object *)0x0; poVar5 = poVar5->next) {
          if ((poVar5->class == 9) && ((int)poVar5->tribe == (int)sVar1)) {
            bVar7 = true;
            if ((ushort)(byte)poVar5->field_0x9a <
                unit_type_array_building[(byte)poVar5->field_0x9e].builders_wanted) {
              poVar13 = (T_object *)0x0;
              if (((*(ushort *)&poVar5->field_0x92 != 0) &&
                  (poVar4 = object_by_id[*(ushort *)&poVar5->field_0x92], (poVar4->flags2 & 1) == 0)
                  ) && (poVar4->class != 0)) {
                poVar13 = poVar4;
              }
              if ((poVar13 != (T_object *)0x0) && (poVar13->state != 1)) goto LAB_004d9d75;
            }
            else {
LAB_004d9d75:
              bVar7 = false;
            }
            if ((bVar7) &&
               (iVar12 = cell_distance_squared
                                   (CONCAT11(bVar11,bVar10) & 0xfefe,
                                    CONCAT13(bVar11,CONCAT12(bVar10,CONCAT11((char)(poVar5->y >> 8),
                                                                             (char)(poVar5->x >> 8))
                                                            )) & 0xfefefefe),
               iVar12 <= iVar14 * iVar14)) {
              local_8 = SUB41(poVar5,0);
              uStack_7 = (undefined1)((uint)poVar5 >> 8);
              uStack_6 = (undefined2)((uint)poVar5 >> 0x10);
              break;
            }
          }
        }
        if (CONCAT22(uStack_6,CONCAT11(uStack_7,local_8)) != 0) {
          bVar8 = true;
          person->flags3 = person->flags3 | 1;
          order_build(person,(T_object *)CONCAT22(uStack_6,CONCAT11(uStack_7,local_8)));
        }
      }
      if (bVar8) {
        return;
      }
      bVar8 = false;
      if ((game_state.tribes[person->tribe].player_type == 1) &&
         (((((byte)game_state.game_flags & 0x10) == 0 || (person->model == 2)) ||
          (person->model == 7)))) {
        uVar2 = person->x;
        uVar3 = person->y;
        for (pbVar6 = game_state.tribes[person->tribe].buildings; pbVar15 = (T_building *)0x0,
            pbVar6 != (T_building *)0x0; pbVar6 = (T_building *)pbVar6->next_in_list) {
          bVar10 = pbVar6->model;
          if ((((unit_type_array_building[bVar10].flags & 0x20) != 0) &&
              ((int)pbVar6->inside < (int)(uint)unit_type_array_building[bVar10].slots)) &&
             ((bVar10 != 4 &&
              ((pbVar6->state == 2 &&
               (iVar14 = cell_distance_squared
                                   (CONCAT13(bStack_9,CONCAT12(bStack_a,CONCAT11((char)(uVar3 >> 8),
                                                                                 (char)(uVar2 >> 8))
                                                              )) & 0xfffffefe,
                                    CONCAT22(uStack_6,CONCAT11((char)(pbVar6->y >> 8),
                                                               (char)(pbVar6->x >> 8))) & 0xfffffefe
                                   ), pbVar15 = pbVar6, iVar14 < 0x101)))))) break;
        }
        if (pbVar15 != (T_building *)0x0) {
          bVar8 = true;
          person->flags3 = person->flags3 | 1;
          order_enter_building(person,(int)pbVar15);
        }
      }
    }
    if (!bVar8) {
      person->idle_turns = 0x80;
    }
  }
  return;
}
