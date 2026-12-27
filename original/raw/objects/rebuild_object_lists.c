#include "../original.h"

// 004ee300
/* Rebuild all object lists after loading */

void rebuild_object_lists(void)

{
  ushort uVar1;
  T_object *poVar2;

  free_objects_high = (T_object *)0x0;
  free_objects_low = (T_object *)0x0;
  objects_active = (T_object *)0x0;
  objects_dying = (T_object *)0x0;
  object_count = 0;
  object_count_low = 0;
  poVar2 = first_primary_object;
  if (first_primary_object < primary_objects_end) {
    do {
      if (poVar2->class == 0) {
        if ((poVar2->flags2 & 1) != 0) {
          poVar2->next = objects_dying;
          poVar2->previous = (T_object *)0x0;
          objects_dying = poVar2;
          if (poVar2->next != (T_object *)0x0) {
            poVar2->next->previous = poVar2;
          }
          uVar1 = poVar2->id;
          goto joined_r0x004ee3d4;
        }
        if (poVar2->id < 0x280) {
          poVar2->next = free_objects_low;
          poVar2->previous = (T_object *)0x0;
          free_objects_low = poVar2;
          if (poVar2->next != (T_object *)0x0) {
            poVar2->next->previous = poVar2;
          }
        }
        else {
          poVar2->next = free_objects_high;
          poVar2->previous = (T_object *)0x0;
          free_objects_high = poVar2;
          if (poVar2->next != (T_object *)0x0) {
            poVar2->next->previous = poVar2;
          }
        }
      }
      else {
        poVar2->next = objects_active;
        poVar2->previous = (T_object *)0x0;
        objects_active = poVar2;
        if (poVar2->next != (T_object *)0x0) {
          poVar2->next->previous = poVar2;
        }
        uVar1 = poVar2->id;
joined_r0x004ee3d4:
        object_count = object_count + 1;
        if (uVar1 < 0x280) {
          object_count_low = object_count_low + 1;
        }
      }
      poVar2 = poVar2 + 1;
    } while (poVar2 < primary_objects_end);
  }
  free_secondary_objects = (T_object *)0x0;
  secondary_objects_active = (T_object *)0x0;
  secondary_object_count = 0;
  guard_post_count = 0;
  poVar2 = first_secondary_object;
  if (first_secondary_object < secondary_objects_end) {
    do {
      if (poVar2->class == 0) {
        poVar2->next = free_secondary_objects;
        poVar2->previous = (T_object *)0x0;
        free_secondary_objects = poVar2;
        if (poVar2->next != (T_object *)0x0) {
          poVar2->next->previous = poVar2;
        }
      }
      else {
        poVar2->next = secondary_objects_active;
        poVar2->previous = (T_object *)0x0;
        secondary_objects_active = poVar2;
        if (poVar2->next != (T_object *)0x0) {
          poVar2->next->previous = poVar2;
        }
        secondary_object_count = secondary_object_count + 1;
      }
      poVar2 = poVar2 + 1;
    } while (poVar2 < secondary_objects_end);
  }
  return;
}
