#include "../original.h"

// 005018c0
/* WARNING: Removing unreachable block (ram,0x00501976) */
/* WARNING: Removing unreachable block (ram,0x00501980) */
/* Join a marching group or start one */

void join_marching_formation(T_person *object)

{
  byte *pbVar1;
  short sVar2;
  undefined2 uVar3;
  undefined2 uVar4;
  byte bVar5;
  ushort uVar6;
  T_person *leader;
  T_person *person;
  uint uVar7;
  int iVar8;
  ushort *puVar9;
  uint uVar10;
  T_person *local_4;

  local_4 = (T_person *)0x0;
  if ((object->assignment & 0x20) == 0) {
    if (object->formation_delay == 0) {
      if (((object->speed != 0) && ((object->flags2 & 0x800) == 0)) &&
         ('\x17' < (char)object->recovery_counter)) {
        object->formation_delay = 0x18;
        bVar5 = find_marching_formation((T_object *)object,(T_object **)&local_4);
        if (bVar5 == 0) {
          leader = (T_person *)find_marching_leader((T_object *)object);
          person = local_4;
          if ((leader != (T_person *)0x0) &&
             (person = (T_person *)create_object(10,1,leader->tribe,(T_position *)&leader->x),
             person != (T_person *)0x0)) {
            uVar3 = leader->waypoint_x;
            uVar4 = leader->waypoint_y;
            person->turn_to_x = uVar3;
            person->turn_to_y = uVar4;
            uVar10 = (uint)(ushort)(uVar3 - person->x);
            uVar7 = (uint)(ushort)(person->turn_to_y - person->y);
            if (0x7fff < uVar10) {
              uVar10 = uVar10 - 0x10000;
            }
            if (0x7fff < uVar7) {
              uVar7 = uVar7 - 0x10000;
            }
            uVar6 = calc_angle(uVar10,-uVar7);
            person->heading = uVar6 & 0x7ff;
            person->substate = leader->model;
            update_marching_offsets(person);
            sVar2 = movement_types[leader->physics].speed;
            person->speed = (short)((int)((int)sVar2 + ((int)sVar2 >> 0x1f & 0xfU)) >> 4) + sVar2;
            bVar5 = *(byte *)((int)&person->anchor_x + 1);
            if (bVar5 < 0xb) {
              *(ushort *)((int)person->orders + (uint)bVar5 * 2 + -0x21) = leader->id;
              iVar8 = 0;
              puVar9 = &person->anchor_y;
              *(char *)&person->anchor_x = (char)person->anchor_x + '\x01';
              do {
                if (*puVar9 == 0) break;
                puVar9 = puVar9 + 1;
                iVar8 = iVar8 + 1;
              } while (iVar8 < 0xc);
              *(char *)((int)&person->anchor_x + 1) = (char)iVar8;
              leader->flags2 = leader->flags2 | 0x200000;
              *(byte *)&leader->assignment = (byte)leader->assignment | 0x20;
              leader->speed = person->speed / 2;
            }
          }
          local_4 = person;
          recruit_marching_people(local_4,leader,(T_object *)object);
          return;
        }
        pbVar1 = (byte *)((int)&local_4->anchor_x + 1);
        bVar5 = *pbVar1;
        if (bVar5 < 0xb) {
          *(ushort *)((int)local_4->orders + (uint)bVar5 * 2 + -0x21) = object->id;
          iVar8 = 0;
          puVar9 = &local_4->anchor_y;
          *(char *)&local_4->anchor_x = (char)local_4->anchor_x + '\x01';
          do {
            if (*puVar9 == 0) break;
            puVar9 = puVar9 + 1;
            iVar8 = iVar8 + 1;
          } while (iVar8 < 0xc);
          *pbVar1 = (byte)iVar8;
          object->flags2 = object->flags2 | 0x200000;
          *(byte *)&object->assignment = (byte)object->assignment | 0x20;
          object->speed = local_4->speed / 2;
          return;
        }
      }
    }
    else {
      object->formation_delay = object->formation_delay - 1;
    }
  }
  return;
}
