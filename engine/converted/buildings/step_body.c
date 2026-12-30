#include "../original.h"

// 005029d0
/* Body, spirit, and return of a Shaman or a new wild person */

void step_body(T_person *person)

{
  ushort uVar1;
  undefined2 x;
  undefined2 uVar2;
  undefined2 y;
  undefined2 uVar4;
  undefined4 uVar3;
  bool bVar5;
  undefined1 uVar6;
  char cVar7;
  short sVar8;
  T_object *poVar9;
  uint uVar10;
  int iVar11;
  struct __attribute__((packed)) { T_position local_c; char gap_4[2]; undefined4 local_4; } frame_c;

  switch(person->substate) {
  case 0:
    if ((person->flags2 & 0x40000000) != 0) {
      person->life = 4;
      person->flags2 = person->flags2 & 0xbfffffff;
      set_object_model(&person->sprite,
                       (byte)person_animations
                             [person_animation_rows[(byte)person->link + 0xab] * 2 + 1],
                       person_animations[person_animation_rows[(byte)person->link + 0xab] * 2]);
      person->frame = 0;
    }
    sVar8 = person->life + -1;
    person->life = sVar8;
    if (sVar8 < 1) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      return;
    }
    break;
  case 1:
    *(undefined1 *)&person->cargo = 1;
    iVar11 = calc_point_height(person->x,person->y);
    person->flags4 = person->flags4 & 0xfffffbff;
    person->height = (short)iVar11;
    if ((person->flags2 & 0x40000000) != 0) {
      person->life = 0x80;
      person->flags2 = person->flags2 & 0xbfffffff;
      set_object_model(&person->sprite,
                       (byte)person_animations
                             [person_animation_rows[(byte)person->link + 0xa2] * 2 + 1],
                       person_animations[person_animation_rows[(byte)person->link + 0xa2] * 2]);
      person->frame = 0;
    }
    sVar8 = person->life + -1;
    person->life = sVar8;
    if (sVar8 < 1) {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
      return;
    }
    break;
  case 2:
    if ((person->flags2 & 0x40000000) != 0) {
      person->life = 3;
      person->flags2 = person->flags2 & 0xbfffffff;
      set_object_model(&person->sprite,
                       (byte)person_animations
                             [person_animation_rows[(byte)person->link + 0xb4] * 2 + 1],
                       person_animations[person_animation_rows[(byte)person->link + 0xb4] * 2]);
      person->frame = 0;
    }
    sVar8 = person->life + -1;
    person->life = sVar8;
    if (sVar8 < 1) {
      person->substate = 3;
      person->flags2 = person->flags2 | 0x40000000;
    }
    cVar7 = terrain_supports_person(&person->x);
    if (cVar7 == '\0') {
      frame_c.local_c.height = person->height;
      x = person->x;
      y = person->y;
      frame_c.local_c.x = x;
      frame_c.local_c.y = y;
      iVar11 = calc_point_height(x,y);
      frame_c.local_c.height = (short)iVar11;
      create_object(7,0x41,person->tribe,&frame_c.local_c);
      return;
    }
    break;
  case 3:
    if ((person->flags2 & 0x40000000) != 0) {
      person->life = 0x20;
      person->flags2 = person->flags2 & 0xbfffffff;
      iVar11 = (int)person_animation_rows[(byte)person->link + 0xb4];
      set_object_model(&person->sprite,(byte)person_animations[iVar11 * 2 + 1],
                       person_animations[iVar11 * 2]);
      uVar1 = person->render_flags;
      uVar10 = uVar1 | 0x2000;
      person->render_flags = (ushort)uVar10;
      uVar6 = (undefined1)uVar1;
      uVar10 = CONCAT11((char)(uVar10 >> 8),uVar6) | 0x4000;
      person->render_flags = (ushort)uVar10;
      if (iVar11 != 0x6c) {
        person->frame_time = 0;
        person->render_flags = (ushort)CONCAT31((int3)(uVar10 >> 8),uVar6) | 2;
        person->frame = animation_directions[(short)person_animations[iVar11 * 2]].frame_count - 1;
      }
    }
    sVar8 = person->height + 0x28;
    cVar7 = *(char *)((int)&person->assignment + 1);
    person->height = sVar8;
    if (cVar7 != '\0') {
      iVar11 = calc_point_height(person->x,person->y);
      if ((short)iVar11 + 0x200 <= (int)sVar8) {
        uVar10 = (uint)*(byte *)((int)&person->assignment + 1);
        if (uVar10 != 0) {
          do {
            poVar9 = create_object(5,0xb,0xff,(T_position *)&person->x);
            if (poVar9 == (T_object *)0x0) break;
            uVar10 = uVar10 - 100;
            poVar9->height = person->height;
            poVar9->flags2 = poVar9->flags2 | 4;
            play_sound(person,0xb,0);
          } while (0 < (int)uVar10);
        }
        *(undefined1 *)((int)&person->assignment + 1) = 0;
      }
    }
    sVar8 = person->life + -1;
    person->life = sVar8;
    if (sVar8 < 1) {
      person->substate = 4;
      person->flags2 = person->flags2 | 0x40000000;
    }
    if ((char)person->link == '\x01') {
      person->angle = person->angle + 0x5b & 0x7ff;
      return;
    }
    break;
  case 4:
    if ((person->flags2 & 0x40000000) != 0) {
      *(byte *)&person->render_flags = (byte)person->render_flags | 0x10;
      person->life = 300;
      cVar7 = *(char *)((int)&person->link + 1);
      person->flags2 = person->flags2 & 0xbfffffff;
      if (cVar7 == '\a') {
        person->life = 300;
      }
    }
    if ((person->life == 5) && (*(char *)((int)&person->link + 1) == '\a')) {
      iVar11 = *(int *)&person->anchor_x;
      if ((game_state.tribes[iVar11].shaman == (T_person *)0x0) &&
         ((game_state.tribes[iVar11].people_count != 0 &&
          (poVar9 = create_object(7,8,(byte)iVar11,(T_position *)&game_state.tribes[iVar11].start_x),
          poVar9 != (T_object *)0x0)))) {
        wave_hurts_enemies(poVar9);
      }
    }
    sVar8 = person->life + -1;
    person->life = sVar8;
    if (sVar8 < 1) {
      person->substate = 5;
      person->flags2 = person->flags2 | 0x40000000;
      return;
    }
    break;
  case 5:
    bVar5 = true;
    if (*(char *)((int)&person->link + 1) == '\x01') {
      cVar7 = wild_respawn_allowed();
      if (cVar7 == '\0') {
        bVar5 = false;
      }
      else {
        PART(frame_c.local_4,0,2) = person->x;
        PART(frame_c.local_4,2,2) = person->y;
        random_walkable_place(&frame_c.local_4);
        frame_c.local_c.height = 0;
        frame_c.local_c.x = (ushort)frame_c.local_4;
        frame_c.local_c.y = PART(frame_c.local_4,2,2);
      }
    }
    else {
      uVar2 = game_state.tribes[*(int *)&person->anchor_x].start_x;
      uVar4 = game_state.tribes[*(int *)&person->anchor_x].start_y;
      frame_c.local_c.height = game_state.tribes[*(int *)&person->anchor_x].start_height;
      frame_c.local_c.x = uVar2;
      frame_c.local_c.y = uVar4;
    }
    if (!bVar5) {
      remove_object((T_object *)person);
      return;
    }
    iVar11 = 0;
    cVar7 = *(char *)((int)&person->link + 1);
    if ((cVar7 != '\a') || (game_state.tribes[*(int *)&person->anchor_x].shaman == (T_person *)0x0)) {
      PART(uVar3,0,2) = person->anchor_x;
      PART(uVar3,2,2) = person->anchor_y;
      iVar11 = create_person_with_burst(cVar7,uVar3,&frame_c.local_c,0);
    }
    if (iVar11 != 0) {
      if ((*(char *)(iVar11 + 0x2b) == '\a') && (*(sbyte *)(iVar11 + 0x2f) == player_tribe)) {
        play_sound(0,0x6b,1);
      }
      *(undefined2 *)(iVar11 + 0x5d) = 0;
      remove_object((T_object *)person);
      return;
    }
    break;
  case 6:
    remove_object((T_object *)person);
  }
  return;
}
