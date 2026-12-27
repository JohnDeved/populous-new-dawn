#include "../original.h"

// 00518390
/* Pose of a Firewarrior once his shot is gone */

void pose_after_shot(T_person *person)

{
  byte bVar1;
  sbyte sVar2;
  bool bVar3;
  T_object *poVar4;

  if ((person->vehicle == 0) || (bVar3 = true, (person->flags4 & 0x2000000) == 0)) {
    bVar3 = false;
  }
  if (!bVar3) {
    person->speed = 0;
  }
  if ((person->flags2 & 0x800000) != 0) {
    poVar4 = building_at_person((T_object *)person,'\x04');
    if (poVar4 != (T_object *)0x0) {
      bVar1 = *(byte *)(person_animation_rows + person->model + 0x75);
      set_person_animation(person,(ushort)bVar1);
      person->frame_time = 1;
      bVar1 = animation_directions[(short)person_animations[(uint)(ushort)bVar1 * 2]].frame_count;
      sVar2 = draw_types[person->draw_type].step;
      *(byte *)&person->render_flags = (byte)person->render_flags | 2;
      person->frame = bVar1 * (sVar2 + 1) - 1;
      return;
    }
  }
  if (person->vehicle != 0) {
    *(uint *)&object_by_id[person->vehicle]->field_0x92 =
         *(uint *)&object_by_id[person->vehicle]->field_0x92 | 2;
    person->assignment = person->assignment & 0xfdff;
    set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
    return;
  }
  step_person_idle_gesture(person,8);
  return;
}
