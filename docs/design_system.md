Minor:

# Module: Custom-made design system with reusable components, including a proper color palette, typography, and icons (minimum: 10 reusable components) (Minor — 1 pt)

To create a visually coherent system and simplify the frontend, we created our own design system.

Typography and palette are defined in `app/src/app/[lang]/globals.css`.
We use only one font: Comic Sans.
We use a large palette inspired by the original MS Paint palette, modified to ensure sufficient contrast (see the accessibility module and WCAG).

We also defined the following reusable components:
- `app/src/components/Avatar.tsx` displays a user's avatar in a round shape.
- `app/src/components/Button.tsx` is a general-purpose button for different actions. It offers several color styles, selected with the `variant` prop (for example, `variant="purple"` displays a button in purple and lavender shades).
- `app/src/components/ButtonLink.tsx` is an extension of Button, used when clicking the button redirects to another page.
- `app/src/components/EditButton.tsx` is an extension of Button, used to switch to edit mode.
- `app/src/components/LoadMoreButton.tsx` is a "+" button that loads more items in paginated lists, with a loading state.
- `app/src/components/Card.tsx` creates a box with rounded corners to delimit an area of the screen. Its colors are chosen with the `color` (border) and `background` props.
- `app/src/components/Icon.tsx` displays a small image as an icon.
- `app/src/components/NavLink.tsx` is a link for the navigation menu, with an optional icon. It highlights the current page (bold and underlined), and the `matchPrefix` option also highlights it on sub-pages (for example, `/gallery/12`).
- `app/src/components/NavButton.tsx` has the same look as NavLink, but is a button used for actions rather than navigation.
- `app/src/components/FilterLink.tsx` is a link used to filter content.
- `app/src/components/Form.tsx` contains reusable form components: `FormField` (label and input, with an optional hint, an error message and a styled file upload), `TextAreaField`, `CheckboxField`, and `FormError` / `FormStatus` (messages announced by screen readers). They are built for accessibility (labels linked to fields, `aria-invalid`, `aria-describedby`), and their border color can be chosen (`purple`, `red` or `darkgreen`).

**Main Files:**

## 1. How It Works

Defining the color palette and typography in a single place (`app/src/app/[lang]/globals.css`) makes changes easier: to change a color, we only need to edit this file.
Since `globals.css` is imported in `app/src/app/[lang]/layout.tsx`, all pages have access to this information, and colors can be used by their defined names.

Creating reusable components in `app/src/components/` avoids repeating code and makes the design more consistent (same borders on every card, same avatar display on every page).

To use a reusable component in a page, import it (for example: `import Button from '@/components/Button';`), then use it in the code (for example: `<Button className="px-6 py-3" type="submit">Button content</Button>`).