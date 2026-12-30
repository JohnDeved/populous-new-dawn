#include "../original.h"

// 00502910
/* Set up the body of a dead person and its phase */

void init_body(T_object *param_1)

{
  byte bVar1;
  T_person *person;
  char cVar2;
  T_creation_args *pcVar3;

  if ((param_1->flags2 & 0x400) == 0) {
    pcVar3 = (T_creation_args *)0x0;
  }
  else {
    param_1->flags2 = param_1->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar3 = creation_args_top;
  }
  if (pcVar3 == (T_creation_args *)0x0) {
    remove_object(param_1);
    return;
  }
  person = *(T_person **)pcVar3;
  insert_object_in_cell(param_1,&param_1->x);
  param_1->field_0x75 = 1;
  bVar1 = person->model;
  param_1->field_0x74 = bVar1;
  param_1->angle = person->angle;
  if (bVar1 != 1) {
    param_1->field_0x77 = (char)person->cargo;
    if (person->model == 7) {
      param_1->field_0x75 = 7;
      *(int *)&param_1->field_0x68 = (int)person->tribe;
    }
    if ((bVar1 != 1) && (cVar2 = person_is_drowning(person), cVar2 == '\0')) {
      param_1->substate = 0;
      goto LAB_00502993;
    }
  }
  param_1->substate = 3;
LAB_00502993:
  param_1->flags2 = param_1->flags2 | 0x40000000;
  if ((param_1->flags2 & 0x100000) != 0) {
    return;
  }
  empty_unit_function(param_1);
  param_1->state = 0xc;
  init_object_state(param_1);
  return;
}
