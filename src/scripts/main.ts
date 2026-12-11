import { initLocaleLinks } from './locale';
import { initNavigation, initFloatingContact } from './navigation';
import { initForm } from './form';
import { initMotion } from './motion';
// Decorative failures must not break navigation or contact controls.
initLocaleLinks();
initNavigation();
initFloatingContact();
initForm();
initMotion();
