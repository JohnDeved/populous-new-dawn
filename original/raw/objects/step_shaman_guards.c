#include "../original.h"

// 004f0460
/* Place followers that guard their Shaman (order 30) around her */

void step_shaman_guards(void)

{
  char cVar1;
  byte bVar2;
  T_person *person;
  T_person *ppVar3;
  char cVar4;
  ushort uVar5;
  ushort uVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  char cVar11;
  char cVar12;
  ushort order_index;
  int iVar13;
  uint uVar14;
  short sVar15;
  ushort uVar16;
  uint uVar17;
  int *piVar18;
  undefined2 local_86;
  ushort local_84;
  ushort local_82;
  undefined8 local_80;
  int local_78;
  int local_74;
  T_building *local_70;
  ushort local_6c;
  undefined1 local_6a;
  undefined1 local_69;
  int local_68;
  uint local_64;
  undefined8 local_60;
  undefined4 local_58;
  uint local_54;
  T_position local_50;
  int local_48;
  ushort local_44;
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

  local_74 = 0;
  PART(local_80,4,4) = 0x89d1c8;
  do {
    if ((*(char *)(PART(local_80,4,4) + 0xc20) != '\0') &&
       (person = *(T_person **)(PART(local_80,4,4) + 0x89d), person != (T_person *)0x0)) {
      local_78 = 0xffffff;
      if (person->speed != 0) {
        person->disguise = person->disguise | 4;
      }
      bVar2 = person->disguise;
      person->disguise = bVar2 & 0xfe;
      local_54 = (uint)(bVar2 & 1);
      if (*(short *)(PART(local_80,4,4) + 0x917) != 0) {
        if (*(char *)(PART(local_80,4,4) + 0x91b) == '\0') {
LAB_004f05a6:
          order_index = 0;
          PART(local_80,0,2) = person->x;
          PART(local_80,2,2) = person->y;
          local_68 = 0;
          local_70 = (T_building *)building_at_person((T_object *)person,'\0');
          if (local_70 == (T_building *)0x0) {
            iVar13 = is_worshipping(person);
            if (iVar13 != 0) {
              iVar13 = 0;
              uVar17 = (uint)person->immediate_order;
              if ((uVar17 != 0) ||
                 (uVar17 = (uint)person->orders[person->order_cursor], uVar17 != 0)) {
                iVar13 = uVar17 * 10 + 0x938830;
              }
              worship_approach_point(object_by_id[*(ushort *)(iVar13 + 6)],(T_position *)&local_80);
            }
          }
          else {
            building_outside_point(local_70,(short *)&local_80);
            PART(local_80,0,4) =
                 CONCAT22((PART(local_80,2,2) & 0xfe00) + 0x100,
                          ((ushort)(uint)local_80 & 0xfe00) + 0x100);
            if (local_70->tribe != local_74) {
              local_68 = 1;
              person->disguise = person->disguise | 1;
            }
          }
          if ((local_54 != 0) && (local_68 == 0)) {
            for (ppVar3 = *(T_person **)(PART(local_80,4,4) + 0x881); ppVar3 != (T_person *)0x0;
                ppVar3 = (T_person *)ppVar3->next_in_list) {
              if (((ppVar3->immediate_order != 0) && (ppVar3->orders[ppVar3->order_cursor] != 0)) &&
                 (game_state.orders[ppVar3->orders[ppVar3->order_cursor]].command == 0x1e)) {
                remove_current_order(ppVar3);
                ppVar3->flags2 = ppVar3->flags2 | 0x10;
                ppVar3->flags3 = ppVar3->flags3 & 0xfffffffe;
              }
            }
          }
          local_82 = CONCAT11((char)((uint)local_80 >> 0x18),(char)((uint)local_80 >> 8)) & 0xfefe;
          PART(local_86,0,1) = (char)local_82;
          cVar4 = (char)local_86;
          PART(local_86,1,1) = (char)(local_82 >> 8);
          cVar11 = PART(local_86,1,1);
          PART(local_86,1,1) = PART(local_86,1,1) + '\x02';
          local_86 = CONCAT11(PART(local_86,1,1),(char)local_86 + -2);
          uVar16 = local_86;
          local_44 = local_86;
          local_86 = CONCAT11(PART(local_86,1,1),cVar4);
          uVar5 = local_86;
          local_3c = local_86;
          cVar12 = cVar4 + '\x02';
          local_86 = CONCAT11(PART(local_86,1,1),cVar12);
          uVar6 = local_86;
          local_34 = local_86;
          local_86 = CONCAT11(cVar11,cVar12);
          uVar7 = local_86;
          local_2c = local_86;
          cVar1 = cVar11 + -2;
          local_86 = CONCAT11(cVar1,cVar12);
          uVar8 = local_86;
          local_24 = local_86;
          local_86 = CONCAT11(cVar1,cVar4);
          uVar9 = local_86;
          local_1c = local_86;
          local_86 = CONCAT11(cVar1,cVar4 + -2);
          uVar10 = local_86;
          local_14 = local_86;
          local_86 = CONCAT11(cVar11,cVar4 + -2);
          local_c = local_86;
          local_4 = local_82;
          local_48 = ((uVar16 & 0xfe) * 2 | uVar16 & 0xfe00) * 4 + 0x8a03e4;
          local_40 = ((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4;
          local_38 = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
          local_30 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
          local_28 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
          local_20 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
          local_18 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
          local_10 = ((local_86 & 0xfe) * 2 | local_86 & 0xfe00) * 4 + 0x8a03e4;
          local_8 = ((local_82 & 0xfe) * 2 | local_82 & 0xfe00) * 4 + 0x8a03e4;
          if (person->speed == 0) {
            bVar2 = person->disguise;
            if ((bVar2 & 4) != 0) {
              iVar13 = 0;
              uVar16 = 0;
              person->disguise = bVar2 & 0xfb;
              person->disguise = bVar2 & 0xf9;
              do {
                local_50.height = 0;
                local_50.x = (ushort)local_80;
                local_50.y = PART(local_80,2,2);
                move_by_angle(&local_50,uVar16,200);
                cVar12 = standing_collision(&local_50.x,'\0');
                if (cVar12 != '\0') {
                  person->disguise = person->disguise | 2;
                  break;
                }
                iVar13 = iVar13 + 1;
                uVar16 = uVar16 + 0x100 & 0x7ff;
              } while (iVar13 < 8);
            }
          }
          else {
            person->disguise = person->disguise & 0xfd;
          }
          if ((person->disguise & 2) != 0) {
            PART(local_80,0,4) =
                 CONCAT22((PART(local_80,2,2) & 0xfe00) + 0x100,((ushort)local_80 & 0xfe00) + 0x100);
          }
          if ((person->speed == 0) || (local_70 != (T_building *)0x0)) {
            *(ushort *)(PART(local_80,4,4) + 0x919) = *(short *)(PART(local_80,4,4) + 0x919) + 0x38U & 0x7ff
            ;
          }
          PART(local_60,4,4) = (int)*(short *)(PART(local_80,4,4) + 0x919);
          piVar18 = &local_48;
          local_58 = (undefined4)(0x800 / (longlong)(int)*(short *)(PART(local_80,4,4) + 0x917));
          do {
            for (ppVar3 = (T_person *)object_by_id[*(short *)(*piVar18 + 6)]; ppVar3 != (T_person *)0x0;
                ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
              if (((ppVar3->class == 1) && (ppVar3->tribe == local_74)) &&
                 (iVar13 = has_active_order(ppVar3,0x1e), iVar13 != 0)) {
                if (ppVar3->speed < local_78) {
                  local_78 = (int)ppVar3->speed;
                }
                if ((local_68 == 0) || ((person_types[ppVar3->model].flags & 0x4000) != 0)) {
                  PART(local_60,0,4) = (uint)local_80;
                  move_by_angle((T_position *)&local_60,
                                (ushort)ppVar3->guard_place * (short)local_58 +
                                (short)PART(local_60,4,4) & 0x7ff,200);
                  set_direct_person_destination(ppVar3,(uint *)&local_60);
                  ppVar3->flags2 = ppVar3->flags2 | 0x200000;
                }
                else if (order_index == 0) {
                  order_index = allocate_person_order();
                  if (order_index != 0) {
                    local_6a = 0;
                    local_69 = 0;
                    local_84 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
                    local_6c = local_84;
                    fill_order(order_index,0x15,(uint *)&local_6c,2);
                    if (order_index != 0) goto LAB_004f0ae2;
                  }
                }
                else {
LAB_004f0ae2:
                  ppVar3->flags2 = ppVar3->flags2 | 0x10;
                  attach_person_order(ppVar3,order_index,-1);
                }
              }
            }
            piVar18 = piVar18 + 2;
          } while (piVar18 < &stack0x00000000);
          if (((person->speed == 0) || (local_78 < 1)) || (0xfffffe < local_78)) goto LAB_004f0ba5;
          local_78 = local_78 - ((int)(local_78 * 4 + (local_78 * 4 >> 0x1f & 0x1fU)) >> 5);
          if (local_78 < 0x10) {
            local_78 = 0x10;
          }
        }
        else {
          *(undefined1 *)(PART(local_80,4,4) + 0x91b) = 0;
          sVar15 = 0;
          for (ppVar3 = *(T_person **)(PART(local_80,4,4) + 0x881); ppVar3 != (T_person *)0x0;
              ppVar3 = (T_person *)ppVar3->next_in_list) {
            iVar13 = has_active_order(ppVar3,0x1e);
            if (iVar13 != 0) {
              ppVar3->guard_place = (byte)sVar15;
              sVar15 = sVar15 + 1;
            }
          }
          *(short *)(PART(local_80,4,4) + 0x917) = sVar15;
          if (sVar15 != 0) goto LAB_004f05a6;
          if (person->speed == 0) goto LAB_004f0ba5;
          uVar17 = (int)movement_types[person->physics].speed >> 2;
          if (uVar17 == 0) {
            uVar17 = 1;
          }
          uVar14 = game_state.random * 0x24a1 + 0x24df;
          local_64 = uVar14 >> 0xd | uVar14 * 0x80000;
          PART(local_78,0,2) = movement_types[person->physics].speed + (short)(local_64 % uVar17);
          game_state.random = local_64;
          person->speed = (short)local_78;
          if ((person->flags3 & 0x80000) == 0) goto LAB_004f0ba5;
          PART(local_78,0,2) = (short)local_78 * 2;
        }
        person->speed = (short)local_78;
      }
    }
LAB_004f0ba5:
    PART(local_80,4,4) = PART(local_80,4,4) + 0xc65;
    local_74 = local_74 + 1;
    if (3 < local_74) {
      return;
    }
  } while( true );
}
