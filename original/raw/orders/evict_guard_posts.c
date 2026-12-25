#include "../original.h"

// 005030c0
/* Count guard posts, set their smoke interval and delete the oldest at 64 or more */

void evict_guard_posts(T_object *object)

{
  T_object *poVar1;
  int iVar2;
  short sVar3;
  int iVar4;
  T_object *poVar5;

  guard_post_count = 0;
  for (poVar1 = secondary_objects_active; poVar1 != (T_object *)0x0; poVar1 = poVar1->next) {
    if ((poVar1->class == 10) && (poVar1->model == 0x10)) {
      guard_post_count = guard_post_count + 1;
    }
  }
  guard_post_smoke_interval = 0;
  if ((int)guard_post_count < 0x21) {
    guard_post_smoke_interval = 8;
  }
  if ((int)guard_post_count < 0x16) {
    guard_post_smoke_interval = 4;
  }
  if ((int)guard_post_count < 0xd) {
    guard_post_smoke_interval = 2;
  }
  if (0x3f < (int)guard_post_count) {
    poVar5 = (T_object *)0x0;
    sVar3 = 0;
    for (poVar1 = secondary_objects_active; poVar1 != (T_object *)0x0; poVar1 = poVar1->next) {
      if (((poVar1->class == 10) && (poVar1->model == 0x10)) &&
         (sVar3 < *(short *)&poVar1->field_0x70)) {
        poVar5 = poVar1;
        sVar3 = *(short *)&poVar1->field_0x70;
      }
    }
    iVar4 = 0;
    if (poVar5 == (T_object *)0x0) {
      poVar5 = (T_object *)0x0;
      for (poVar1 = secondary_objects_active; poVar1 != (T_object *)0x0; poVar1 = poVar1->next) {
        if (((poVar1->class == 10) && (poVar1->model == 0x10)) &&
           (iVar2 = calc_distance_toroidal((short *)&object->x,(short *)&poVar1->x), iVar4 < iVar2))
        {
          iVar4 = iVar2;
          poVar5 = poVar1;
        }
      }
      if (poVar5 != (T_object *)0x0) {
        if (guard_post_count != 0) {
          guard_post_count = guard_post_count - 1;
        }
        free_secondary_object(poVar5);
        evict_guard_posts(poVar5);
        if ((poVar5->flags4 & 0x10) != 0) {
          stop_object_sound(0xc0,poVar5);
          return;
        }
      }
    }
    else {
      if (guard_post_count != 0) {
        guard_post_count = guard_post_count - 1;
      }
      free_secondary_object(poVar5);
      evict_guard_posts(poVar5);
      if ((poVar5->flags4 & 0x10) != 0) {
        stop_object_sound(0xc0,poVar5);
      }
    }
  }
  return;
}
