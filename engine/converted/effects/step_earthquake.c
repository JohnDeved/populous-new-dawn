#include "../original.h"

// 0050d9a0
/* Earthquake: shake the camera, damage buildings every 32 turns, drop the ground and open a crack
   halfway */

void step_earthquake(T_object *object)

{
  short *turns_left = (short *)&object->field_0x6c;
  ushort centre;
  byte left;
  byte top;
  byte x;
  byte y;
  int columns;
  int rows;
  int width;
  int depth;
  int phase;
  int shake;
  int distance;
  bool on_edge;
  uint random;
  T_cell *cell;
  T_object *other;
  T_object *dust;
  T_object *smoke;
  T_position place;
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
    play_sound(object,0xad,2);
  }
  phase = *turns_left;
  if (0x3c < phase) {
    phase = 0x78 - phase;
  }
  shake = (((int *)sine_table)[(phase << 9) / 0x78] << 8) >> 0x10;
  if (camera_shake < shake) {
    camera_shake = (byte)shake;
  }
  load_level_flags |= 0x40;
  centre = *(ushort *)&object->field_0x72;
  if ((*turns_left & 0x1f) == 0) {
    y = (centre >> 8) - 0x10;
    for (rows = 0x10; rows != 0; rows = rows + -1) {
      x = centre - 0x10;
      for (columns = 0x10; columns != 0; columns = columns + -1) {
        cell = game_state.cells + ((x & 0xfe) >> 1 | (y & 0xfe) << 6);
        for (other = object_by_id[(short)cell->first_object]; other != (T_object *)0x0;
            other = object_by_id[other->cell_next]) {
          if ((other->class == 2) && (other->model != 0x12)) {
            random = game_state.random * 0x24a1 + 0x24df;
            game_state.random = random >> 0xd | random << 0x13;
            if ((game_state.random & 0x7f) < 0x14) {
              while (other->field_0xa6 != 0) {
                leave_building_slot(other,0);
              }
              create_object(7,0xe,object->tribe,(T_position *)&other->x);
            }
          }
        }
        x = x + 2;
      }
      y = y + 2;
    }
  }
  if (*turns_left != 0x3c) {
    return;
  }
  left = (byte)centre;
  top = (byte)(centre >> 8);
  play_sound(object,0x15,0);
  switch(object->field_0x74) {
  case 0:
    left = left - 0x14;
    top = top - 0x14;
    width = 0x14;
    depth = 10;
    break;
  case 1:
    top = top - 0x14;
    width = 10;
    depth = 0x14;
    break;
  case 2:
    left = left - 0x14;
    width = 0x14;
    depth = 10;
    break;
  case 3:
    left = left - 0x14;
    top = top - 0x14;
    width = 10;
    depth = 0x14;
  }
  y = top;
  for (rows = depth; rows != 0; rows = rows + -1) {
    x = left;
    for (columns = width; columns != 0; columns = columns + -1) {
      cell = game_state.cells + ((x & 0xfe) >> 1 | (y & 0xfe) << 6);
      distance = cell_distance(centre,CONCAT11(y,x));
      if (distance < 0x1000) {
        place.x = (x & 0xfe) << 8;
        place.y = (y & 0xfe) << 8;
        place.height = calc_point_height(place.x,place.y);
        dust = create_object(7,3,object->tribe,&place);
        if (dust != (T_object *)0x0) {
          *(undefined2 *)&dust->field_0x6c = 4;
        }
        cell->height = cell->height + (short)((0x1000 - distance) * -600 / 0x1000);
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
  switch(object->field_0x74) {
  case 0:
    left = left + 10;
    top = top + 0x12;
    width = 10;
    depth = 2;
    break;
  case 1:
    left = left - 2;
    top = top + 10;
    width = 2;
    depth = 10;
    break;
  case 2:
    left = left + 10;
    top = top - 2;
    width = 10;
    depth = 2;
    break;
  case 3:
    left = left + 0x12;
    top = top + 10;
    width = 2;
    depth = 10;
  }
  y = top;
  for (rows = depth; rows != 0; rows = rows + -1) {
    x = left;
    for (columns = width; columns != 0; columns = columns + -1) {
      place.x = (x & 0xfe) << 8;
      place.y = (y & 0xfe) << 8;
      place.height = calc_point_height(place.x,place.y);
      cell = game_state.cells + ((x & 0xfe) >> 1 | (y & 0xfe) << 6);
      if ((terrain_categories[cell->category & 0xf].kind & 2) == 0) {
        create_object(7,0x28,object->tribe,&place);
        random = game_state.random * 0x24a1 + 0x24df;
        game_state.random = random >> 0xd | random << 0x13;
        if (((game_state.random & 1) == 0) &&
           ((terrain_categories[cell->category & 0xf].kind & 0x3c) == 0)) {
          on_edge = false;
          switch(object->field_0x74) {
          case 0:
            on_edge = (rows < depth) && ((columns < 2) || (width - 1 < columns));
            break;
          case 1:
            on_edge = (columns < width) && ((rows < 2) || (depth - 1 < rows));
            break;
          case 2:
            on_edge = (rows == depth) && ((columns < 2) || (width - 1 < columns));
            break;
          case 3:
            on_edge = (columns == width) && ((rows < 2) || (depth - 1 < rows));
          }
          if (on_edge) {
            smoke = create_object(7,0x22,object->tribe,&place);
            if (smoke != (T_object *)0x0) {
              *(short *)&smoke->field_0x70 = *(short *)&smoke->field_0x70 / 8;
            }
          }
        }
      }
      x = x + 2;
    }
    y = y + 2;
  }
  add_burnt_ground(2,CONCAT11(top,left),width,depth);
  queue_terrain_update(*(ushort *)&object->field_0x72,10,1);
  notify_terrain_objects(1,*(ushort *)&object->field_0x72,10,0xffffffff);
}
