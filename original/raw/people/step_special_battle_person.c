#include "../original.h"

// 004dfcc0
/* WARNING: Removing unreachable block (ram,0x004e01a3) */
/* WARNING: Removing unreachable block (ram,0x004e009d) */
/* WARNING: Removing unreachable block (ram,0x004e00a7) */
/* WARNING: Removing unreachable block (ram,0x004dfef7) */
/* WARNING: Removing unreachable block (ram,0x004e01ad) */
/* WARNING: Removing unreachable block (ram,0x004dff01) */
/* State 39 */

byte step_special_battle_person(T_person *person)

{
  byte bVar1;
  short sVar2;
  ushort uVar3;
  uint3 uVar6;
  uint uVar4;
  int iVar5;
  uint uVar7;
  struct __attribute__((packed)) { undefined4 local_18; uint local_14; uint local_10; uint local_c; uint local_8; } frame_18;

  uVar7 = (uint)person->substate;
  switch(uVar7) {
  case 0:
    uVar7 = person->flags2;
    if ((uVar7 & 0x40000000) != 0) {
      person->flags2 = uVar7 & 0xbfffffff;
      step_person_idle_gesture(person,1);
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar7 = uVar4 >> 0xd;
      uVar4 = uVar4 * 0x80000;
      game_state.random = uVar7 | uVar4;
      uVar7 = uVar7 & 0xffff000f;
      sVar2 = (short)uVar7 + 8;
      uVar7 = CONCAT22((ushort)(uVar7 >> 0x10) | (ushort)(uVar4 >> 0x10),sVar2);
      person->timer = sVar2;
    }
    sVar2 = person->timer + -1;
    uVar7 = CONCAT22((short)(uVar7 >> 0x10),sVar2);
    person->timer = sVar2;
    if (sVar2 < 1) {
      uVar6 = (uint3)((uint)game_state.armageddon >> 8);
      if (*(short *)&(game_state.armageddon)->field_0x7a == 0) {
        person->substate = 0;
        person->flags2 = person->flags2 | 0x40000000;
        return (uint)uVar6 << 8;
      }
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      return (uint)uVar6 << 8;
    }
    break;
  case 1:
    uVar7 = person->flags2;
    if ((uVar7 & 0x40000000) != 0) {
      person->flags2 = uVar7 & 0xbfffffff;
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar7 = uVar4 >> 0xd;
      frame_18.local_8 = uVar7 | uVar4 * 0x80000;
      game_state.random = frame_18.local_8;
      person->speed = 0;
      person->timer = ((ushort)uVar7 & 0x1f) + 0x20;
      uVar7 = set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
    }
    sVar2 = person->timer + -1;
    uVar7 = CONCAT22((short)(uVar7 >> 0x10),sVar2);
    person->timer = sVar2;
    if (sVar2 < 1) {
      person->substate = 0;
      person->flags2 = person->flags2 | 0x40000000;
      return uVar7 & 0xffffff00;
    }
    break;
  case 2:
    uVar7 = person->flags2;
    if ((uVar7 & 0x40000000) != 0) {
      person->speed = 0;
      person->flags2 = uVar7 & 0xbfffffff;
      uVar7 = set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
      return uVar7 & 0xffffff00;
    }
    break;
  case 3:
    uVar7 = person->flags2;
    if ((uVar7 & 0x40000000) != 0) {
      person->flags2 = uVar7 & 0xbfffffff;
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar7 = uVar4 >> 0xd;
      frame_18.local_c = uVar7 | uVar4 * 0x80000;
      game_state.random = frame_18.local_c;
      person->speed = 0;
      person->timer = ((ushort)uVar7 & 0x1f) + 0x18;
      uVar7 = set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
      if (game_state.armageddon != (T_object *)0x0) {
        uVar7 = (uint)(ushort)((game_state.armageddon)->x - person->x);
        uVar4 = (uint)(ushort)((game_state.armageddon)->y - person->y);
        if (0x7fff < uVar7) {
          uVar7 = uVar7 - 0x10000;
        }
        if (0x7fff < uVar4) {
          uVar4 = uVar4 - 0x10000;
        }
        uVar3 = calc_angle(uVar7,-uVar4);
        release_route((T_object *)person);
        person->turn_x = uVar3 & 0x7ff;
        uVar7 = person->flags2;
        person->flags2 = uVar7 | 0x80;
        uVar7 = uVar7 | 0x1080;
        person->flags2 = uVar7;
      }
    }
    sVar2 = person->timer + -1;
    uVar7 = CONCAT22((short)(uVar7 >> 0x10),sVar2);
    person->timer = sVar2;
    if (sVar2 < 1) {
      person->substate = 5;
      person->flags2 = person->flags2 | 0x40000000;
      return uVar7 & 0xffffff00;
    }
    break;
  case 4:
    uVar7 = person->flags2;
    if ((uVar7 & 0x40000000) != 0) {
      person->flags2 = uVar7 & 0xbfffffff;
      draw_walk_speed(person);
      set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
      person->order_phase = 0;
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar7 = uVar4 >> 0xd;
      uVar4 = uVar4 * 0x80000;
      frame_18.local_10 = uVar7 | uVar4;
      uVar7 = uVar7 & 0xffff001f;
      sVar2 = (short)uVar7 + 0x20;
      uVar7 = CONCAT22((ushort)(uVar7 >> 0x10) | (ushort)(uVar4 >> 0x10),sVar2);
      game_state.random = frame_18.local_10;
      person->timer = sVar2;
    }
    sVar2 = person->timer + -1;
    person->timer = sVar2;
    uVar6 = (uint3)(CONCAT22((short)(uVar7 >> 0x10),sVar2) >> 8);
    if (sVar2 < 1) {
      person->substate = 3;
      person->flags2 = person->flags2 | 0x40000000;
      return (uint)uVar6 << 8;
    }
    bVar1 = person->order_phase - 1;
    uVar7 = CONCAT31(uVar6,bVar1);
    person->order_phase = bVar1;
    if ((char)bVar1 < '\x01') {
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar7 = uVar4 >> 0xd;
      frame_18.local_14 = uVar7 | uVar4 * 0x80000;
      game_state.random = frame_18.local_14;
      person->order_phase = ((byte)uVar7 & 0xf) + 0x18;
      arena_fighter_place(game_state.armageddon,-1,(int)person->tribe,(ushort *)&frame_18.local_18);
      set_direct_person_destination(person,&frame_18.local_18);
      uVar7 = (uint)(ushort)((ushort)frame_18.local_18 - person->x);
      uVar4 = (uint)(ushort)(PART(frame_18.local_18,2,2) - person->y);
      if (0x7fff < uVar7) {
        uVar7 = uVar7 - 0x10000;
      }
      if (0x7fff < uVar4) {
        uVar4 = uVar4 - 0x10000;
      }
      uVar3 = calc_angle(uVar7,-uVar4);
      uVar7 = person->flags2;
      uVar3 = uVar3 & 0x7ff;
      if ((uVar7 & 0x80) != 0) {
        person->turn_x = uVar3;
      }
      person->heading = uVar3;
      uVar6 = (uint3)(uVar7 >> 8);
      if ((uVar7 & 0x8000) == 0) {
        person->angle = uVar3;
        return (uint)uVar6 << 8;
      }
      person->angle = uVar3 + 0x400 & 0x7ff;
      return (uint)uVar6 << 8;
    }
    break;
  case 5:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      draw_walk_speed(person);
      set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
      arena_fighter_place(game_state.armageddon,-1,(int)person->tribe,(ushort *)&frame_18.local_18);
      set_direct_person_destination(person,&frame_18.local_18);
      uVar7 = (uint)(ushort)((ushort)frame_18.local_18 - person->x);
      uVar4 = (uint)(ushort)(PART(frame_18.local_18,2,2) - person->y);
      if (0x7fff < uVar7) {
        uVar7 = uVar7 - 0x10000;
      }
      if (0x7fff < uVar4) {
        uVar4 = uVar4 - 0x10000;
      }
      uVar3 = calc_angle(uVar7,-uVar4);
      uVar3 = uVar3 & 0x7ff;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_x = uVar3;
      }
      person->heading = uVar3;
      if ((person->flags2 & 0x8000) != 0) {
        uVar3 = uVar3 + 0x400 & 0x7ff;
      }
      person->angle = uVar3;
    }
    uVar4 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar7 = (int)uVar4 >> 0x1f;
    uVar7 = (uVar4 ^ uVar7) - uVar7;
    if ((0x237 < (int)uVar7) ||
       (uVar7 = (int)(short)person->goal_y - (int)(short)person->y, uVar4 = (int)uVar7 >> 0x1f,
       iVar5 = (uVar7 ^ uVar4) - uVar4, uVar7 = CONCAT31((int3)((uint)iVar5 >> 8),1), 0x237 < iVar5)
       ) {
      uVar7 = uVar7 & 0xffffff00;
    }
    if ((char)uVar7 != '\0') {
      person->substate = 3;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
  return uVar7 & 0xffffff00;
}
