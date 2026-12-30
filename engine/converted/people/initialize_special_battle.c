#include "../original.h"

// 004dfac0
/* WARNING: Removing unreachable block (ram,0x004dfbfe) */
/* WARNING: Removing unreachable block (ram,0x004dfc08) */
/* State 39: put a fighter at his place in the final battle, facing the centre. */

void initialize_special_battle(T_person *person)

{
  ushort uVar1;
  int iVar2;
  T_object *object;
  uint uVar3;
  uint uVar4;
  uint *puVar5;
  struct __attribute__((packed)) { ushort local_c; ushort local_a; T_position local_8; char tail[2]; } frame_c;

  leave_vehicle(person,'\x01');
  if (person->model == 7) {
    person->substate = 3;
    person->flags2 = person->flags2 | 0x40000000;
  }
  else {
    arena_fighter_place(game_state.armageddon,(int)person->link,(int)person->tribe,&frame_c.local_c);
    frame_c.local_8.x = frame_c.local_c;
    frame_c.local_8.y = frame_c.local_a;
    frame_c.local_8.height = 0;
    move_object((T_object *)person,&frame_c.local_8);
    iVar2 = calc_point_height(person->x,person->y);
    person->height = (short)iVar2;
    person->flags4 = person->flags4 & 0xfffffbff;
    person->velocity_x = 0;
    person->velocity_height = 0;
    person->velocity_y = 0;
    object = create_object(7,0x20,person->tribe,(T_position *)&person->x);
    if (object != (T_object *)0x0) {
      if ((object->flags2 & 0x100000) == 0) {
        empty_unit_function(object);
        object->state = 0x24;
        init_object_state(object);
      }
      *(undefined2 *)&object->field_0x6c = 0xf;
      set_object_model(&object->sprite,0x2c,0x579);
      if (person->tribe == -1) {
        object->palette = 0;
      }
      else {
        object->palette = tribe_palette[person->tribe][3] - 2;
      }
    }
    person->substate = 1;
    person->render_flags = person->render_flags & 0xffef;
    person->flags2 = person->flags2 | 0x40000000;
  }
  puVar5 = &person->flags2;
  uVar4 = (uint)(ushort)((game_state.armageddon)->x - person->x);
  uVar3 = (uint)(ushort)((game_state.armageddon)->y - person->y);
  if (0x7fff < uVar4) {
    uVar4 = uVar4 - 0x10000;
  }
  if (0x7fff < uVar3) {
    uVar3 = uVar3 - 0x10000;
  }
  uVar1 = calc_angle(uVar4,-uVar3);
  *puVar5 = *puVar5 & 0xffffbfff;
  release_route((T_object *)person);
  person->turn_to_x = uVar1 & 0x7ff;
  person->speed = 0;
  uVar4 = *puVar5;
  *puVar5 = uVar4 | 0x80;
  *puVar5 = uVar4 | 0x1080;
  uVar1 = (person->cargo == 0) - 1 & 4;
  if (((uVar4 & 0x80000) != 0) && (uVar1 = 0xc, (person->flags4 & 0x400) == 0)) {
    uVar1 = 2;
    *puVar5 = uVar4 & 0xffff7fff | 0x1080;
  }
  set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar1 * 9]);
  return;
}
