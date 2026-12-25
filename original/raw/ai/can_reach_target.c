#include "../original.h"

// 004f2c70
/* 1 reachable, 0 not, -1 nobody to test with */

undefined4 can_reach_target(undefined4 param_1,ushort param_2,ushort param_3)

{
  short sVar1;
  T_person *person;
  undefined2 local_c;
  undefined2 local_a;
  struct __attribute__((packed)) { char local_8; char local_7; } frame_8;
  struct __attribute__((packed)) { char local_4; char local_3; } frame_4;

  person = (T_person *)select_computer_person(param_1,0xffffffff,0xffffffff,0xffffffff,1,param_2,7);
  if (person == (T_person *)0x0) {
    return 0xffffffff;
  }
  local_c = param_2 & 0xfffe;
  frame_4.local_4 = (char)local_c + '\x01';
  PART(local_c,1,1) = (byte)(local_c >> 8) & 0xfe;
  local_a = param_3 & 0xfefe;
  frame_4.local_3 = PART(local_c,1,1) + 1;
  frame_8.local_8 = (char)local_a + '\x01';
  frame_8.local_7 = PART(local_a,1,1) + '\x01';
  sVar1 = build_corrected_route(person,(uint *)&frame_4.local_4,(uint *)&frame_8.local_8,0);
  if (sVar1 != 0) {
    return 1;
  }
  person->flags4 = person->flags4 & 0xefffffff;
  return 0;
}
