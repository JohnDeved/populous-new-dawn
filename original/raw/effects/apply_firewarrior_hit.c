#include "../original.h"

// 00514410
/* WARNING: Removing unreachable block (ram,0x005148ef) */
/* WARNING: Removing unreachable block (ram,0x005148e5) */
/* WARNING: Removing unreachable block (ram,0x00514897) */
/* WARNING: Removing unreachable block (ram,0x005148a1) */
/* Damage and push from a Firewarrior shot */

void apply_firewarrior_hit(T_object *object)

{
  byte bVar1;
  T_object *object_00;
  T_person *ppVar2;
  T_person *person;
  T_building *pbVar3;
  bool bVar4;
  bool bVar5;
  char cVar6;
  ushort uVar7;
  uint uVar8;
  uint uVar9;
  int iVar10;
  T_object *poVar11;
  T_building *pbVar12;
  T_object *poVar13;
  short sVar14;
  uint local_8;

  bVar4 = false;
  if ((object->flags4 & 0x800) == 0) {
    object_00 = object_by_id[*(ushort *)&object->field_0x88];
    ppVar2 = (T_person *)object_by_id[*(ushort *)&object->field_0x8a];
    PART(local_8,0,2) = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    uVar7 = (ushort)local_8;
    local_8 = (uint)(ushort)local_8;
    uVar8 = (local_8 & 0xfe) * 2 | local_8 & 0xfe00;
    uVar9 = (uint)(short)(&game_state.cells[0].first_object)[uVar8 * 2];
    person = (T_person *)object_by_id[uVar9];
    while (person != (T_person *)0x0) {
      bVar5 = true;
      if ((person->class == 1) && (cVar6 = objects_allied((T_object *)person,object), cVar6 != '\0'))
      {
        bVar5 = false;
      }
      if (bVar5) {
        bVar1 = person->class;
        if (bVar1 == 1) {
          if ((object->flags3 & 0x80000) == 0) {
            iVar10 = 100;
          }
          else {
            iVar10 = bloodlust_damage_factor * 100;
          }
          damage_person(person,object->tribe,iVar10,'\0');
          if (game_state.tribes[person->tribe].player_type == 1) {
            note_shot(game_state.tribes + person->tribe,(T_object *)person,object);
          }
          person->flags2 = person->flags2 | 0x10;
          if (person->life < 1) {
            pbVar12 = (T_building *)0x0;
            if (((*(ushort *)&object->field_0x88 != 0) &&
                (pbVar3 = (T_building *)object_by_id[*(ushort *)&object->field_0x88],
                (pbVar3->flags2 & 1) == 0)) && (pbVar3->class != 0)) {
              pbVar12 = pbVar3;
            }
            if (pbVar12 != (T_building *)0x0) {
              credit_attack_kill(pbVar12,(T_object *)person);
            }
          }
        }
        else if (bVar1 == 4) {
          damage_vehicle(person,object->tribe,100);
        }
        else if (((bVar1 == 5) && ((unit_type_array_scenery[person->model].flags & 0x40000) != 0))
                && (person->recovery_counter == 0)) {
          person->recovery_counter = 1;
          person->motion_timer = uVar7;
        }
        if (person == ppVar2) {
          bVar4 = true;
        }
      }
      uVar9 = (uint)person->cell_next;
      person = (T_person *)object_by_id[uVar9];
    }
    if (ppVar2 != (T_person *)0x0) {
      if (object_00 != (T_object *)0x0) {
        add_alert(object_00,object_00->tribe,CONCAT31((int3)(uVar9 >> 8),ppVar2->tribe),3);
      }
      if (ppVar2->class == 1) {
        if (bVar4) {
          iVar10 = firewarrior_damage;
          if ((object_00 != (T_object *)0x0) &&
             (poVar11 = building_at_person(object_00,'\x04'), iVar10 = firewarrior_damage,
             poVar11 != (T_object *)0x0)) {
            iVar10 = firewarrior_damage_tower;
          }
          if ((ppVar2->model == 7) && (ppVar2->vehicle != 0)) {
            iVar10 = ppVar2->max_life * shaman_in_vehicle_damage;
          }
          else {
            iVar10 = (short)person_types[ppVar2->model].shot_damage * iVar10;
          }
          iVar10 = (int)(iVar10 + (iVar10 >> 0x1f & 0xffU)) >> 8;
          if ((object->flags3 & 0x80000) != 0) {
            iVar10 = iVar10 * bloodlust_damage_factor;
          }
          damage_person(ppVar2,object->tribe,iVar10,'\0');
          if (ppVar2->life < 1) {
            leave_vehicle(ppVar2,'\x01');
          }
          if (game_state.tribes[ppVar2->tribe].player_type == 1) {
            note_shot(game_state.tribes + ppVar2->tribe,(T_object *)ppVar2,object);
          }
          if (object_00 != (T_object *)0x0) {
            if (ppVar2->model == 6) {
              request_return_fire(ppVar2,(int)object_00);
            }
            else if (ppVar2->model == 8) {
              angel_attacked_by_firewarrior(ppVar2,object_00);
            }
          }
          if (ppVar2->life < 1) {
            pbVar12 = (T_building *)0x0;
            if (((*(ushort *)&object->field_0x88 != 0) &&
                (pbVar3 = (T_building *)object_by_id[*(ushort *)&object->field_0x88],
                (pbVar3->flags2 & 1) == 0)) && (pbVar3->class != 0)) {
              pbVar12 = pbVar3;
            }
            if (pbVar12 != (T_building *)0x0) {
              credit_attack_kill(pbVar12,(T_object *)ppVar2);
            }
          }
        }
      }
      else if ((ppVar2->class == 2) &&
              (((&game_state.cells[0].building)[uVar8 * 2] & 0x3ff) == ppVar2->id)) {
        if (((object_00 == (T_object *)0x0) ||
            (poVar11 = building_at_person(object_00,'\x04'), iVar10 = firewarrior_damage_tower,
            poVar11 == (T_object *)0x0)) &&
           (iVar10 = firewarrior_damage, game_state.tribes[ppVar2->tribe].player_type == 1)) {
          note_shot(game_state.tribes + ppVar2->tribe,(T_object *)ppVar2,object);
        }
        sVar14 = (short)iVar10;
        if ((object->flags3 & 0x80000) != 0) {
          sVar14 = sVar14 * (short)bloodlust_damage_factor;
        }
        damage_building((T_building *)ppVar2,sVar14,object->tribe);
        if (ppVar2->recovery_counter == 0) {
          ppVar2->recovery_counter = 1;
          ppVar2->motion_timer = uVar7;
        }
      }
    }
    for (ppVar2 = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar8 * 2]];
        ppVar2 != (T_person *)0x0; ppVar2 = (T_person *)object_by_id[ppVar2->cell_next]) {
      if (((ppVar2->flags2 & 0x10) != 0) &&
         (ppVar2->flags2 = ppVar2->flags2 & 0xffffffef, (ppVar2->flags4 & 0x100) != 0)) {
        bVar4 = true;
        if (((person_types[ppVar2->model].flags & 0x200) != 0) && (0 < ppVar2->life)) {
          bVar4 = false;
        }
        if (ppVar2->vehicle != 0) {
          poVar11 = object_by_id[ppVar2->vehicle];
          poVar13 = (T_object *)0x0;
          if (((poVar11->flags2 & 1) == 0) && (poVar11->class != 0)) {
            poVar13 = poVar11;
          }
          if (poVar13 != (T_object *)0x0) {
            poVar13->field_0xa0 = 1;
          }
          if (0 < ppVar2->life) {
            bVar4 = false;
          }
        }
        if (bVar4) {
          uVar9 = ppVar2->flags2;
          ppVar2->flags2 = uVar9 | 0x2000;
          ppVar2->flags2 = uVar9 | 0x82000;
          ppVar2->flags3 = ppVar2->flags3 | 8;
          if (object_00 == (T_object *)0x0) {
            uVar9 = (uint)(ushort)(ppVar2->x - object->x);
            uVar8 = (uint)(ushort)(ppVar2->y - object->y);
            if (0x7fff < uVar9) {
              uVar9 = uVar9 - 0x10000;
            }
            if (0x7fff < uVar8) {
              uVar8 = uVar8 - 0x10000;
            }
          }
          else {
            uVar9 = (uint)(ushort)(ppVar2->x - object_00->x);
            uVar8 = (uint)(ushort)(ppVar2->y - object_00->y);
            if (0x7fff < uVar9) {
              uVar9 = uVar9 - 0x10000;
            }
            if (0x7fff < uVar8) {
              uVar8 = uVar8 - 0x10000;
            }
          }
          uVar7 = calc_angle(uVar9,-uVar8);
          ground_velocity(&ppVar2->push_x,(T_position *)&ppVar2->x,0x40,uVar7 & 0x7ff);
          ppVar2->push_height = ppVar2->push_height + 0x6e;
        }
        else {
          ppVar2->push_height = 0x24;
        }
        refresh_person_animation(ppVar2);
      }
    }
  }
  return;
}
