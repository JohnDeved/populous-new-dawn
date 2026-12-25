#include "../original.h"

// 00445c50
/* Enter a creature state: set speed, timer and flags, then the animation */

uint init_creature_state(T_object *object)

{
  byte bVar1;
  uint uVar2;
  short sVar3;
  ushort uVar4;
  uint uVar5;
  uint extraout_EAX;
  uint uVar6;

  object->flags2 = object->flags2 & 0xfffffffd;
  object->render_flags = object->render_flags & 0xfeff;
  uVar6 = (int)movement_types[object->physics].speed >> 2;
  if (uVar6 == 0) {
    uVar6 = 1;
  }
  uVar5 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar5 >> 0xd | uVar5 * 0x80000;
  sVar3 = (short)((int)movement_types[object->physics].speed + game_state.random % uVar6);
  object->speed = sVar3;
  if ((object->flags3 & 0x80000) != 0) {
    object->speed = sVar3 * 2;
  }
  uVar6 = object->state - 1;
  switch(uVar6) {
  case 0:
    uVar6 = init_deadly_water_state(object);
    object->flags2 = object->flags2 | 0x100000;
    break;
  case 1:
    *(undefined2 *)&object->field_0x86 = 0;
    break;
  case 2:
    uVar6 = cancel_obstacle_steering(object);
    *(undefined2 *)&object->field_0x84 = 0x80;
    break;
  case 3:
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    uVar5 = uVar6 >> 0xd | uVar6 * 0x80000;
    game_state.random = uVar5;
    object->speed = 0;
    uVar6 = uVar5 / 0xf;
    *(short *)&object->field_0x84 = (short)((ulonglong)uVar5 % 0xf) + 0xf;
    break;
  case 4:
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    uVar5 = uVar6 >> 0xd | uVar6 * 0x80000;
    game_state.random = uVar5;
    object->speed = 0;
    uVar6 = uVar5 / 0xf;
    *(short *)&object->field_0x84 = (short)((ulonglong)uVar5 % 0xf) + 0xf;
    break;
  case 5:
    uVar6 = cancel_obstacle_steering(object);
    *(undefined2 *)&object->field_0x84 = 0x80;
    break;
  case 6:
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    uVar5 = uVar6 >> 0xd | uVar6 * 0x80000;
    game_state.random = uVar5;
    object->speed = 0;
    uVar6 = uVar5 / 0xf;
    *(short *)&object->field_0x84 = (short)((ulonglong)uVar5 % 0xf) + 0xf;
    break;
  case 10:
    uVar6 = cancel_obstacle_steering(object);
    *(undefined2 *)&object->field_0x84 = 0x80;
    break;
  case 0xb:
    uVar6 = (uint)object->model * 2;
    bVar1 = unit_type_creature_ARRAY_005a7848[object->model].field_0x18;
    object->speed = 0;
    *(ushort *)&object->field_0x84 = (ushort)bVar1;
    break;
  case 0xc:
    uVar6 = cancel_obstacle_steering(object);
    *(undefined2 *)&object->field_0x84 = 0x80;
    break;
  case 0xd:
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    uVar5 = uVar6 >> 0xd | uVar6 * 0x80000;
    game_state.random = uVar5;
    object->speed = 0;
    uVar6 = uVar5 / 0xf;
    *(short *)&object->field_0x84 = (short)((ulonglong)uVar5 % 0xf) + 0xf;
    break;
  case 0xe:
    uVar6 = init_creature_flee(object);
    break;
  case 0xf:
    cancel_obstacle_steering(object);
    sVar3 = movement_types[object->physics].speed;
    *(undefined2 *)&object->field_0x84 = 0x80;
    uVar4 = sVar3 * 6;
    uVar6 = (uint)uVar4;
    object->speed = uVar4;
    break;
  case 0x10:
    uVar6 = init_creature_kill(object);
    break;
  case 0x11:
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
    *(short *)&object->field_0x84 =
         (short)((int)(uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0x10
                >> 1) +
         (short)(game_state.random %
                (uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0x10);
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    uVar2 = uVar6 >> 0xd;
    uVar6 = uVar6 * 0x80000;
    game_state.random = uVar2 | uVar6;
    release_route(object);
    uVar5 = object->flags2;
    object->flags2 = uVar5 | 0x80;
    object->flags2 = uVar5 | 0x1080;
    uVar2 = uVar2 & 0xffff07ff;
    uVar6 = uVar2 | uVar6;
    object->turn_x = (ushort)uVar2;
    break;
  case 0x12:
    uVar6 = release_animation(object);
    *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffdffff;
    break;
  case 0x13:
    object->flags2 = object->flags2 | 0x1000;
    *(undefined2 *)&object->field_0x84 = 0x80;
    break;
  case 0x14:
    *(undefined2 *)&object->field_0x84 = 100;
    *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x20000;
    object->height = *(short *)&object->field_0x93;
    object->speed = 0;
    start_one_off_morph(object,8,0x1f,0x14);
    uVar6 = extraout_EAX;
    break;
  case 0x15:
    uVar6 = release_animation(object);
    break;
  case 0x16:
    object->speed = 0;
    object->flags2 = object->flags2 | 0x10000;
    *(undefined2 *)&object->field_0x82 = 0;
    uVar6 = *(uint *)&object->field_0x7a;
    uVar5 = uVar6;
    if (uVar6 != 0xffffffff) {
      uVar5 = uVar6 & 0xfe;
      game_state.cells[((uVar6 & 0xfe00) >> 1 | uVar5) >> 1].flags =
           game_state.cells[((uVar6 & 0xfe00) >> 1 | uVar5) >> 1].flags & 0xffff7fff;
      *(undefined4 *)&object->field_0x7a = 0xffffffff;
    }
    uVar6 = CONCAT22((short)(uVar5 >> 0x10),*(short *)&object->field_0x88);
    object->flags2 = object->flags2 | 0x100000;
    if ((*(short *)&object->field_0x88 != 0) && (uVar6 = live_object(uVar6), uVar6 != 0)) {
      *(char *)(uVar6 + 0x90) = *(char *)(uVar6 + 0x90) + -1;
    }
  }
  if ((object->render_flags & 0x100) == 0) {
    uVar6 = set_creature_animation(object);
  }
  return uVar6;
}
