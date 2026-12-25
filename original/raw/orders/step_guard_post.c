#include "../original.h"

// 00502eb0
/* One turn of a guard post: smoke, flame, sound, and removal after 3000 turns */

void step_guard_post(T_object *post)

{
  short sVar1;
  uint uVar2;
  char cVar3;
  int iVar4;
  uint uVar5;
  T_object *poVar6;
  undefined2 local_16;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar4 = calc_point_height(post->x,post->y);
  post->flags4 = post->flags4 & 0xfffffbff;
  post->height = (short)iVar4;
  uVar5 = cosmetic_random * 0x24a1 + 0x24df;
  uVar2 = uVar5 >> 0xd;
  frame_8.local_8.x = (((ushort)uVar2 & 0x3f) + post->x) - 0x20;
  uVar5 = (uVar2 | uVar5 * 0x80000) * 0x24a1 + 0x24df;
  uVar2 = uVar5 >> 0xd;
  cosmetic_random = uVar2 | uVar5 * 0x80000;
  frame_8.local_8.y = (((ushort)uVar2 & 0x3f) + post->y) - 0x20;
  frame_8.local_8.height = post->height + 0x6e;
  if ((((guard_post_smoke_interval != 0) && ((guard_post_smoke_interval - 1 & post->counter) == 0))
      && (cVar3 = secondary_pool_has_room(7,3), cVar3 != '\0')) &&
     (poVar6 = create_secondary_object(7,3,player_tribe,&frame_8.local_8), poVar6 != (T_object *)0x0)) {
    uVar5 = cosmetic_random * 0x24a1 + 0x24df;
    uVar2 = uVar5 >> 0xd;
    cosmetic_random = uVar2 | uVar5 * 0x80000;
    poVar6->speed = ((ushort)uVar2 & 0x1f) + 4;
  }
  step_flame_frame(post);
  if ((post->flags4 & 0x10) == 0) {
    play_sound(post,0xc0,0x40);
  }
  sVar1 = *(short *)&post->field_0x70;
  *(short *)&post->field_0x70 = sVar1 + 1;
  if ((sVar1 < 0xbb9) &&
     (local_16 = CONCAT11((char)(post->y >> 8),(char)(post->x >> 8)),
     (terrain_categories
      [(&game_state.cells[0].category)[((local_16 & 0xfe) * 2 | local_16 & 0xfe00) * 4] & 0xf].kind
     & 0x3e) == 0)) {
    return;
  }
  if (post != guard_post_preview) {
    delete_object(post);
  }
  return;
}
