#include "../original.h"

// 004dd700
/* Create an extra Angel with a variant number, used when the last Angel splits */

void create_angel(T_person *object,byte param_2)

{
  T_object *poVar1;
  T_object *object_00;
  T_person *person;

  person = (T_person *)create_object(1,8,object->tribe,(T_position *)&object->x);
  if (person != (T_person *)0x0) {
    copy_object_template(person,object);
    person->substate = 0xd;
    person->flags2 = person->flags2 | 0x40000000;
    person->work_target = 0;
    person->water_delay = param_2;
    move_object((T_object *)person,(T_position *)&object->x);
    step_angel(person);
    if (person->work_target != 0) {
      poVar1 = object_by_id[person->work_target];
      object_00 = object_by_id[object->work_target];
      copy_object_template(object_00,poVar1);
      move_object(object_00,(T_position *)&poVar1->x);
    }
  }
  return;
}
