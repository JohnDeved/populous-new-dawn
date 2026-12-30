#include "../original.h"

// 0050e060
/* Volcano: raise a cone, set people on fire, collapse buildings, start lava and throw rocks */

void step_volcano(T_object *object)

{
  short *turns_left = (short *)&object->field_0x6c;
  ushort centre;
  byte x;
  byte y;
  int columns;
  int rows;
  int phase;
  int shake;
  int age;
  int distance;
  int wanted;
  int i;
  uint random;
  uint random_2;
  byte rocks;
  T_cell *cell;
  T_object *other;
  T_object *made;
  T_position place;
  struct { T_cell *cell; ushort place, unused; } around [9];
  undefined4 music [38];

  reset_music_settings(music);
  *turns_left = *turns_left + -1;
  if (*turns_left == 0) {
    set_music_value((int)music,DAT_005e4bfc);
    set_effect_music(sound_related,(int)music);
    remove_object(object);
    return;
  }
  if ((object->flags4 & 0x10) == 0) {
    random = cosmetic_random * 0x24a1 + 0x24df;
    cosmetic_random = random >> 0xd | random << 0x13;
    choose_music_section((int)music,(undefined4 *)(&PTR_DAT_005da060)[cosmetic_random & 3]);
    set_effect_music(sound_related,(int)music);
    play_sound(object,0xaf,2);
  }
  phase = *turns_left;
  if (0x50 < phase) {
    phase = 0xa0 - phase;
  }
  shake = (((int *)sine_table)[(phase << 9) / 0xa0] << 7) >> 0x10;
  if (camera_shake < shake) {
    camera_shake = (byte)shake;
  }
  load_level_flags |= 0x40;
  age = 0xa0 - *turns_left;
  if (age <= 0x50) {
    if (age == 0x50) {
      play_sound(object,0xb0,0);
    }
    return;
  }
  if (0x8b < age) {
    return;
  }
  centre = *(ushort *)&object->field_0x72;
  age = age + -0x50;
  y = (centre >> 8) - 0xe;
  for (rows = 0xe; rows != 0; rows = rows + -1) {
    x = centre - 0xe;
    for (columns = 0xe; columns != 0; columns = columns + -1) {
      cell = game_state.cells + ((x & 0xfe) >> 1 | (y & 0xfe) << 6);
      distance = cell_distance(centre,CONCAT11(y,x));
      if (distance < 0xa00) {
        distance = distance + -0x500; /* from the rim */
        if (distance < 0) {
          wanted = 1;
          if (-distance <= 0x280) {
            wanted = (((int *)cosine_table)[(-distance << 10) / 0x500] << 10) >> 0x10;
          }
          if (wanted != cell->height) {
            cell->height = cell->height + (short)((wanted - cell->height) / (0x3c - age));
          }
        }
        else {
          wanted = ((0x500 - distance) << 10) / 0x500;
          if (cell->height < wanted) {
            cell->height = cell->height + (short)((wanted - cell->height) / (0x3c - age));
          }
        }
        if (cell->height < 0) {
          cell->height = 0;
        }
        if (0x400 < cell->height) {
          cell->height = 0x400;
        }
      }
      x = x + 2;
    }
    y = y + 2;
  }
  if ((0x18 < age) && (age < 0x33)) {
    place = *(T_position *)&object->x;
    random = game_state.random * 0x24a1 + 0x24df;
    random = random >> 0xd | random << 0x13;
    random_2 = random * 0x24a1 + 0x24df;
    random_2 = random_2 >> 0xd | random_2 << 0x13;
    game_state.random = random_2;
    move_by_angle(&place,random_2 & 0x7ff,(random & 0x1ff) * 2 + 0x600);
    create_object(5,0xd,object->tribe,&place);
  }
  if ((0x22 < age) && (age < 0x47)) {
    place = *(T_position *)&object->x;
    random = game_state.random * 0x24a1 + 0x24df;
    random = random >> 0xd | random << 0x13;
    random_2 = random * 0x24a1 + 0x24df;
    random_2 = random_2 >> 0xd | random_2 << 0x13;
    game_state.random = random_2;
    move_by_angle(&place,random_2 & 0x7ff,(random & 0x7f) * 2);
    random = game_state.random * 0x24a1 + 0x24df;
    random = random >> 0xd | random << 0x13;
    game_state.random = random;
    rocks = random & 7;
    if (rocks < 2) {
      random = random * 0x24a1 + 0x24df;
      random = random >> 0xd | random << 0x13;
      game_state.random = random;
      for (i = random & 7; i != 0; i = i + -1) {
        create_object(8,7,object->tribe,&place);
      }
    }
    else if (rocks < 4) {
      made = create_object(8,8,object->tribe,&place);
      if (made != (T_object *)0x0) {
        made->height = made->height + 100;
      }
    }
  }
  if ((0x27 < age) && (age < 0xa1)) {
    place = *(T_position *)&object->x;
    random = game_state.random * 0x24a1 + 0x24df;
    random = random >> 0xd | random << 0x13;
    random_2 = random * 0x24a1 + 0x24df;
    random_2 = random_2 >> 0xd | random_2 << 0x13;
    game_state.random = random_2;
    move_by_angle(&place,random_2 & 0x7ff,(random & 0x7f) * 2);
    made = create_object(7,0x40,object->tribe,&place);
    if (made != (T_object *)0x0) {
      made->flags4 |= 0x400000;
    }
  }
  if (age == 0x1e) {
    centre = *(ushort *)&object->field_0x72;
    y = (centre >> 8) - 6;
    for (rows = 6; rows != 0; rows = rows + -1) {
      x = centre - 6;
      for (columns = 6; columns != 0; columns = columns + -1) {
        cell = game_state.cells + ((x & 0xfe) >> 1 | (y & 0xfe) << 6);
        for (other = object_by_id[(short)cell->first_object]; other != (T_object *)0x0;
            other = object_by_id[other->cell_next]) {
          if (other->class == 1) {
            if ((other->model != 7) || (other->tribe != object->tribe)) {
              other->flags2 |= 8;
              note_attacker_tribe(other,object->tribe);
            }
          }
          else if ((other->class == 2) && (other->state != 3)) {
            if ((other->flags2 & 0x100000) == 0) {
              empty_unit_function(other);
              other->state = 3;
              init_object_state(other);
            }
            other->substate = 1;
            other->flags2 |= 0x40000000;
          }
        }
        x = x + 2;
      }
      y = y + 2;
    }
  }
  if (0x1d < age) {
    neighbour_cells(&object->x,(int *)around);
    wanted = (age + -0x1e) * 0x3b0 / 0x1e;
    cell = around[8].cell; /* the middle */
    cell->cliff = cell->cliff + 10 > 0xff ? 0xff : cell->cliff + 10;
    cell->flags |= 0xc000000;
    cell->darkness = 0x80;
    for (i = 0; i < 9; i = i + 1) {
      cell = around[i].cell;
      if (cell->height < wanted) {
        cell->height = (short)wanted;
        cell->cliff = cell->cliff + 0x10 > 0xff ? 0xff : cell->cliff + 0x10;
        cell->flags |= 0xc000000;
        cell->darkness = 0x80;
      }
    }
    if (age == 0x1e) {
      create_object(7,0x22,object->tribe,(T_position *)&object->x);
      create_object(7,0x23,object->tribe,(T_position *)&object->x);
    }
  }
  queue_terrain_update(*(ushort *)&object->field_0x72,7,1);
  notify_terrain_objects(1,*(ushort *)&object->field_0x72,7,0xffffffff);
}
