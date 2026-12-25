#include "../original.h"

// 004facf0
/* WARNING: Type propagation algorithm not settling */
/* Show a reward and hand it over 82 turns after it is claimed */

void deliver_reward(T_object *object)

{
  byte bVar1;
  T_building *building;
  T_object *poVar2;
  char cVar3;
  ushort uVar4;
  short sVar5;
  int iVar6;
  T_object *poVar7;
  uint uVar8;
  T_person *person;
  undefined4 uVar9;
  undefined4 local_14;
  undefined4 local_10;
  T_position local_8;

  if ((object->flags2 & 4) != 0) {
    object->substate = 0;
    object->flags2 = object->flags2 & 0xfffffffb;
  }
  if (object->substate == 0) {
    uVar8 = 0xffffffff;
    object->substate = 1;
    cVar3 = object->field_0x7c;
    if (cVar3 == '\x02') {
      uVar8 = (uint)*(ushort *)&unit_type_array_building[*(int *)&object->field_0x74].field_0xa;
    }
    else if (cVar3 == '\x06') {
      uVar8 = 0x420;
    }
    else if (cVar3 == '\v') {
      uVar8 = (uint)spell_table[*(int *)&object->field_0x74].reward_sprite;
    }
    if (-1 < (int)uVar8) {
      set_object_model(&object->sprite,0,(ushort)uVar8);
    }
    uVar4 = object->render_flags;
    PART(local_14,0,2) = object->x;
    PART(local_14,2,2) = object->y;
    object->render_flags = uVar4 | 0x8000;
    sVar5 = 800;
    object->render_flags = uVar4 | 0x8080;
    object->render_flags = uVar4 & 0xffef | 0x8080;
    PART(local_10,0,2) = CONCAT11((char)(PART(local_14,2,2) >> 8),(char)((ushort)local_14 >> 8));
    uVar8 = ((ushort)local_10 & 0xfe) * 2 | (ushort)local_10 & 0xfe00;
    uVar4 = (&game_state.cells[0].building)[uVar8 * 2] & 0x3ff;
    if (uVar4 != 0) {
      building = (T_building *)object_by_id[uVar4];
      if (((*(byte *)((int)&game_state.cells[0].flags + uVar8 * 4 + 1) & 2) == 0) ||
         (building->model != 0x12)) {
        if (building->class == 9) {
          building_plan_outside_point();
        }
        else {
          building_outside_point(building,(short *)&local_14);
        }
      }
      else {
        sVar5 = building_socket_point(building,'\x01',(T_position *)&local_10);
        local_14 = local_10;
      }
    }
    local_8.height = 0;
    local_8.x = (ushort)local_14;
    local_8.y = PART(local_14,2,2);
    move_object(object,&local_8);
    iVar6 = calc_point_height(object->x,object->y);
    object->height = (short)iVar6;
    object->flags4 = object->flags4 & 0xfffffbff;
    uVar4 = *(ushort *)&object->draw_stage;
    object->height = object->height + sVar5;
    if (uVar4 == 0) {
      poVar7 = create_object(6,8,0xff,(T_position *)&object->x);
      if (poVar7 == (T_object *)0x0) goto LAB_004faf03;
      set_object_model(&poVar7->sprite,0x2b,0x589);
      poVar7->flags3 = poVar7->flags3 | 0x400;
      poVar7->morph = 1;
      add_terrain_light(poVar7,4,4,0);
      *(ushort *)&object->draw_stage = poVar7->id;
    }
    else {
      poVar7 = (T_object *)0x0;
      if (((uVar4 != 0) && (poVar2 = object_by_id[uVar4], (poVar2->flags2 & 1) == 0)) &&
         (poVar2->class != 0)) {
        poVar7 = poVar2;
      }
    }
    if (poVar7 != (T_object *)0x0) {
      poVar7->height = object->height + -0x50;
    }
  }
LAB_004faf03:
  if (*(short *)&object->field_0x7a == 0) {
    if ((object->counter & 3) == 0) {
      PART(local_10,0,2) = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
      person = (T_person *)
               object_by_id
               [(short)(&game_state.cells[0].first_object)
                       [(((ushort)local_10 & 0xfe) * 2 | (ushort)local_10 & 0xfe00) * 2]];
      if (person != (T_person *)0x0) {
        while (((person->class != 1 || (person->tribe == -1)) ||
               (((person->flags4 & 0x800) != 0 ||
                (iVar6 = has_active_order(person,0x1d), iVar6 == 0))))) {
          person = (T_person *)object_by_id[person->cell_next];
          if (person == (T_person *)0x0) {
            return;
          }
        }
        object->field_0x7e = person->tribe;
        object->field_0x7f = 6;
        *(undefined2 *)&object->field_0x7a = 0x52;
        play_sound(0,0x70,1);
        object->field_0x7f = 1;
        return;
      }
    }
  }
  else {
    if ((object->field_0x7f != '\0') &&
       (cVar3 = object->field_0x7f + -1, object->field_0x7f = cVar3, cVar3 == '\0')) {
      *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
      if ((uint)(byte)object->field_0x7e == (int)player_tribe) {
        start_reward_flight(object);
      }
      poVar7 = (T_object *)0x0;
      if (((*(ushort *)&object->draw_stage != 0) &&
          (poVar2 = object_by_id[*(ushort *)&object->draw_stage], (poVar2->flags2 & 1) == 0)) &&
         (poVar2->class != 0)) {
        poVar7 = poVar2;
      }
      if (poVar7 != (T_object *)0x0) {
        *(undefined2 *)&object->draw_stage = 0;
        remove_object(poVar7);
      }
    }
    sVar5 = *(short *)&object->field_0x7a + -1;
    *(short *)&object->field_0x7a = sVar5;
    if (sVar5 < 1) {
      local_14 = CONCAT31(((B3 *)((uint8_t *)&(local_14) + 1))->v,1);
      cVar3 = object->field_0x7c;
      if (cVar3 == '\x02') {
        uVar9 = 0xb;
        if (object->field_0x80 == '\x03') {
          allow_building_once(*(undefined4 *)&object->field_0x74,object->field_0x7e,1);
        }
        else {
          allow_building(*(undefined4 *)&object->field_0x74,object->field_0x7e);
        }
      }
      else if (cVar3 == '\x06') {
        bVar1 = object->field_0x7e;
        local_14 = (uint)((B3 *)((uint8_t *)&(local_14) + 1))->v << 8;
        add_slow_mana(bVar1,*(undefined4 *)&object->field_0x70);
        game_state.tribes[bVar1].mana_release_delay = 0;
        uVar9 = local_10;
      }
      else {
        uVar9 = local_10;
        if (cVar3 == '\v') {
          if (spell_table[*(int *)&object->field_0x74].kind == 2) {
            set_special_spell(*(int *)&object->field_0x74);
          }
          uVar9 = 10;
          if (object->field_0x80 == '\x03') {
            add_to_spell_stock(*(int *)&object->field_0x74,(uint)(byte)object->field_0x7e,1);
            add_spell_gift(object->field_0x7e,*(undefined4 *)&object->field_0x74);
          }
          else {
            enable_spell((byte)*(undefined4 *)&object->field_0x74,(uint)(byte)object->field_0x7e);
            add_to_spell_stock(*(int *)&object->field_0x74,(uint)(byte)object->field_0x7e,1);
          }
        }
      }
      if (((char)local_14 != '\0') && (object->field_0x80 == '\x01')) {
        count_permanent_reward(object->field_0x7e,uVar9,*(undefined4 *)&object->field_0x74);
      }
      delete_object(object);
    }
  }
  return;
}
