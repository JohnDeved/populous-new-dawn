#include "../original.h"

// 004facf0
/* Show a reward and hand it over 82 turns after it is claimed */

void deliver_reward(T_object *object)

{
  byte tribe_index;
  T_building *building;
  T_object *linked;
  char kind;
  char turns_left;
  ushort uVar4;
  short sVar5;
  int result;
  T_object *light;
  uint shown_sprite;
  uint cell_index;
  T_person *person;
  undefined4 statistic;
  char counted;
  ushort cell;
  T_position point;
  T_position socket;
  T_position place;
  T_reward *reward;

  reward = (T_reward *)object;
  if ((object->flags2 & 4) != 0) {
    object->substate = 0;
    object->flags2 = object->flags2 & 0xfffffffb;
  }
  if (object->substate == 0) {
    shown_sprite = 0xffffffff;
    object->substate = 1;
    kind = reward->kind;
    if (kind == '\x02') {
      shown_sprite = (uint)*(ushort *)&unit_type_array_building[reward->model].field_0xa;
    }
    else if (kind == '\x06') {
      shown_sprite = 0x420;
    }
    else if (kind == '\v') {
      shown_sprite = (uint)spell_table[reward->model].reward_sprite;
    }
    if (-1 < (int)shown_sprite) {
      set_object_model(&object->sprite,0,(ushort)shown_sprite);
    }
    uVar4 = object->render_flags;
    point.x = object->x;
    point.y = object->y;
    object->render_flags = uVar4 | 0x8000;
    sVar5 = 800;
    object->render_flags = uVar4 | 0x8080;
    object->render_flags = uVar4 & 0xffef | 0x8080;
    cell = CONCAT11((char)(point.y >> 8),(char)(point.x >> 8));
    cell_index = (cell & 0xfe) * 2 | cell & 0xfe00;
    uVar4 = (&game_state.cells[0].building)[cell_index * 2] & 0x3ff;
    if (uVar4 != 0) {
      building = (T_building *)object_by_id[uVar4];
      if (((*(byte *)((int)&game_state.cells[0].flags + cell_index * 4 + 1) & 2) == 0) ||
         (building->model != 0x12)) {
        if (building->class == 9) {
          building_plan_outside_point((int)building,(short *)&point);
        }
        else {
          building_outside_point(building,(short *)&point);
        }
      }
      else {
        sVar5 = building_socket_point(building,'\x01',&socket);
        point.x = socket.x;
        point.y = socket.y;
      }
    }
    place.height = 0;
    place.x = point.x;
    place.y = point.y;
    move_object(object,&place);
    result = calc_point_height(object->x,object->y);
    object->height = (short)result;
    object->flags4 = object->flags4 & 0xfffffbff;
    uVar4 = reward->glow;
    object->height = object->height + sVar5;
    if (uVar4 == 0) {
      light = create_object(6,8,0xff,(T_position *)&object->x);
      if (light == (T_object *)0x0) goto LAB_004faf03;
      set_object_model(&light->sprite,0x2b,0x589);
      light->flags3 = light->flags3 | 0x400;
      light->morph = 1;
      add_terrain_light(light,4,4,0);
      reward->glow = light->id;
    }
    else {
      light = (T_object *)0x0;
      if (((uVar4 != 0) && (linked = object_by_id[uVar4], (linked->flags2 & 1) == 0)) &&
         (linked->class != 0)) {
        light = linked;
      }
    }
    if (light != (T_object *)0x0) {
      light->height = object->height + -0x50;
    }
  }
LAB_004faf03:
  if (reward->timer == 0) {
    if ((object->counter & 3) == 0) {
      cell = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
      person = (T_person *)
               object_by_id
               [(short)(&game_state.cells[0].first_object)
                       [((cell & 0xfe) * 2 | cell & 0xfe00) * 2]];
      if (person != (T_person *)0x0) {
        while (((person->class != 1 || (person->tribe == -1)) ||
               (((person->flags4 & 0x800) != 0 ||
                (result = has_active_order(person,0x1d), result == 0))))) {
          person = (T_person *)object_by_id[person->cell_next];
          if (person == (T_person *)0x0) {
            return;
          }
        }
        reward->winner = person->tribe;
        reward->hide_timer = 6;
        reward->timer = 0x52;
        play_sound(0,0x70,1);
        reward->hide_timer = 1;
        return;
      }
    }
  }
  else {
    if ((reward->hide_timer != '\0') &&
       (turns_left = reward->hide_timer + -1, reward->hide_timer = turns_left, turns_left == '\0')) {
      *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
      if ((uint)(byte)reward->winner == (int)player_tribe) {
        start_reward_flight(object);
      }
      light = (T_object *)0x0;
      if (((reward->glow != 0) &&
          (linked = object_by_id[reward->glow], (linked->flags2 & 1) == 0)) &&
         (linked->class != 0)) {
        light = linked;
      }
      if (light != (T_object *)0x0) {
        reward->glow = 0;
        remove_object(light);
      }
    }
    sVar5 = reward->timer + -1;
    reward->timer = sVar5;
    if (sVar5 < 1) {
      counted = 1;
      kind = reward->kind;
      if (kind == '\x02') {
        statistic = 0xb;
        if (reward->mode == '\x03') {
          allow_building_once(reward->model,(byte)reward->winner,1);
        }
        else {
          allow_building(reward->model,(byte)reward->winner);
        }
      }
      else if (kind == '\x06') {
        tribe_index = reward->winner;
        counted = 0;
        add_slow_mana(tribe_index,reward->mana);
        game_state.tribes[tribe_index].mana_release_delay = 0;
        statistic = 0;
      }
      else {
        statistic = 0;  // any other kind: the original passes on a leftover
        if (kind == '\v') {
          if (spell_table[reward->model].kind == 2) {
            set_special_spell(reward->model);
          }
          statistic = 10;
          if (reward->mode == '\x03') {
            add_to_spell_stock(reward->model,(uint)(byte)reward->winner,1);
            add_spell_gift((byte)reward->winner,reward->model);
          }
          else {
            enable_spell((byte)reward->model,(uint)(byte)reward->winner);
            add_to_spell_stock(reward->model,(uint)(byte)reward->winner,1);
          }
        }
      }
      if ((counted != '\0') && (reward->mode == '\x01')) {
        count_permanent_reward(reward->winner,statistic,reward->model);
      }
      delete_object(object);
    }
  }
  return;
}
