#include "../original.h"

// 004d4040
/* Animation by number. Row 24 in a vehicle, row 7 frozen for a blocked route. Keeps the frame
   unless the new animation is shorter */

void set_person_animation(T_person *object,short index_obj_indexes_table)

{
  byte *pbVar1;
  byte bVar2;
  ushort uVar3;
  ushort uVar4;
  T_object *poVar5;
  uint uVar6;
  bool bVar7;
  T_object *poVar8;

  poVar8 = (T_object *)0x0;
  uVar3 = object->render_flags;
  bVar7 = false;
  uVar4 = object->assignment;
  object->assignment = uVar4 & 0xff7f;
  if (((((object->flags4 & 0x800000) != 0) && (object->vehicle != 0)) &&
      (bVar2 = object->state, bVar2 != 0xb)) &&
     (((bVar2 != 0xe && (bVar2 != 0x29)) && ((uVar4 & 0x200) == 0)))) {
    bVar7 = true;
    index_obj_indexes_table = person_animation_rows[object->model + 0xd8];
    set_object_model(&object->sprite,(byte)person_animations[index_obj_indexes_table * 2 + 1],
                     person_animations[index_obj_indexes_table * 2]);
    uVar4 = object->render_flags;
    object->frame_time = 0;
    object->render_flags = uVar4 | 2;
    object->frame = 0;
    if (((*(ushort *)&object_by_id[object->vehicle]->field_0x7a != 0) &&
        (poVar5 = object_by_id[*(ushort *)&object_by_id[object->vehicle]->field_0x7a],
        (poVar5->flags2 & 1) == 0)) && (poVar5->class != 0)) {
      poVar8 = poVar5;
    }
    if ((poVar8 != (T_object *)0x0) && (poVar8->speed != 0)) {
      object->render_flags = uVar4 & 0xfffd;
    }
  }
  if (!bVar7) {
    set_object_model(&object->sprite,(byte)person_animations[index_obj_indexes_table * 2 + 1],
                     person_animations[index_obj_indexes_table * 2]);
  }
  if (((object->state == 0x21) && (game_state.tribes[object->tribe].player_type != 1)) &&
     ((object->flags2 & 0x80000) == 0)) {
    set_object_model(&object->sprite,
                     (byte)person_animations[person_animation_rows[object->model + 0x3f] * 2 + 1],
                     person_animations[person_animation_rows[object->model + 0x3f] * 2]);
    *(byte *)&object->render_flags = (byte)object->render_flags | 2;
    object->frame_time = 0;
    object->frame = 1;
  }
  bVar2 = object->model;
  if ((person_types[bVar2].flags & 1) != 0) {
    *(byte *)&object->render_flags = (byte)object->render_flags | 0x80;
  }
  if (animation_directions[(short)object->sprite].frame_count <= object->frame) {
    object->frame = 0;
  }
  uVar6 = object->flags4;
  if (((uVar6 & 0x800) != 0) && (object->tribe == player_tribe)) {
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x40;
  }
  if ((uVar6 & 0x1000) != 0) {
    if ((game_state.tribes[player_tribe].flags & 8) == 0) {
      if (object->tribe == player_tribe) {
        pbVar1 = (byte *)((int)&object->render_flags + 1);
        *pbVar1 = *pbVar1 | 0x40;
      }
      else {
        *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
      }
    }
    else {
      pbVar1 = (byte *)((int)&object->render_flags + 1);
      *pbVar1 = *pbVar1 | 0x40;
    }
    if ((bVar2 == 7) && ((game_state.tribes[object->tribe].flags & 0x80000) != 0)) {
      *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
    }
  }
  if ((((((byte)game_state.game_flags & 2) != 0) && ((uVar3 & 0x10) != 0)) &&
      (game_state.armageddon != (T_object *)0x0)) && ((game_state.armageddon)->substate < 2)) {
    *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
  }
  return;
}
