#include "../original.h"

// 004c1940
/* Visit a spell object: run its wind-up or release step, chosen by state */

void step_spell(T_object *object)

{
  switch(object->state) {
  case 1:
    step_spell_windup(object);
    return;
  case 2:
    step_spell_windup(object);
    return;
  case 3:
    step_spell_windup(object);
    return;
  case 4:
    step_spell_windup(object);
    return;
  case 5:
    step_spell_windup(object);
    return;
  case 6:
    step_spell_windup(object);
    return;
  case 7:
    step_spell_windup(object);
    return;
  case 8:
    step_spell_windup(object);
    return;
  case 9:
    step_spell_windup(object);
    return;
  case 10:
    step_spell_windup(object);
    return;
  case 0xb:
    step_spell_windup(object);
    return;
  case 0xc:
    step_spell_windup(object);
    return;
  case 0xd:
    step_spell_windup(object);
    return;
  case 0xe:
    step_spell_windup(object);
    return;
  case 0xf:
    step_spell_windup(object);
    return;
  case 0x10:
    step_spell_windup(object);
    return;
  case 0x11:
    step_spell_windup(object);
    return;
  case 0x12:
    step_spell_windup(object);
    return;
  case 0x13:
    step_spell_windup(object);
    return;
  case 0x14:
    step_spell_windup(object);
    return;
  case 0x15:
    step_spell_windup(object);
    return;
  case 0x51:
    step_spell_release(object);
    return;
  case 0x52:
    step_spell_release(object);
    return;
  case 0x53:
    step_spell_release(object);
    return;
  case 0x54:
    step_spell_release(object);
    return;
  case 0x55:
    step_spell_release(object);
    return;
  case 0x56:
    step_spell_release(object);
    return;
  case 0x57:
    step_spell_release(object);
    return;
  case 0x58:
    step_spell_release(object);
    return;
  case 0x59:
    step_spell_release(object);
    return;
  case 0x5a:
    step_spell_release(object);
  }
  return;
}
