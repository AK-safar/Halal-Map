# Contributing to Halal Map

Thank you for considering contributing to Halal Map! We welcome contributions from everyone. This document provides guidelines and instructions for contributing.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Commit Messages](#commit-messages)
- [Pull Request Process](#pull-request-process)
- [Reporting Issues](#reporting-issues)
- [Feature Requests](#feature-requests)

---

## 🤝 Code of Conduct

We are committed to providing a welcoming and inclusive environment. Please:

- Be respectful to all contributors
- Avoid harassment, discrimination, or offensive language
- Focus on the code, not the person
- Help others learn and grow

---

## 🚀 Getting Started

### 1. Fork the Repository

Click the "Fork" button on GitHub to create your own copy.

### 2. Clone Your Fork

```bash
git clone https://github.com/YOUR-USERNAME/Halal-Map.git
cd Halal-Map
```

### 3. Add Upstream Remote

```bash
git remote add upstream https://github.com/AK-safar/Halal-Map.git
```

### 4. Create a Branch

```bash
git checkout -b feature/your-feature-name
```

### 5. Install Dependencies

```bash
npm install
```

---

## 💻 Development Workflow

### Before You Start

1. **Update your local repository:**
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. **Create a feature branch:**
   ```bash
   git checkout -b feature/my-feature
   ```

### While Developing

1. **Write your code** following our coding standards
2. **Test your changes** locally:
   ```bash
   npm test
   ```
3. **Commit frequently** with clear messages
4. **Push to your fork:**
   ```bash
   git push origin feature/my-feature
   ```

---

## 📝 Coding Standards

### PHP Code

```php
<?php

namespace HalalMap\Features;

/**
 * Example class following PSR-12 standards
 */
class ExampleClass
{
    private $property;

    public function __construct()
    {
        // Constructor code
    }

    /**
     * Example method
     * 
     * @param string $param Parameter description
     * @return bool Result description
     */
    public function exampleMethod(string $param): bool
    {
        // Code here
        return true;
    }
}
?>
```

**PHP Standards:**
- Follow PSR-12 coding style
- Use type hints for parameters and return types
- Add PHP 8 features (named arguments, match expressions, etc.)
- Use meaningful variable and function names
- Add documentation comments for classes and methods
- Keep functions focused and under 50 lines when possible

### JavaScript Code

```javascript
/**
 * Example JavaScript module
 * @module example
 */

const ExampleModule = (() => {
  // Private variables
  const state = {};

  // Private methods
  const init = () => {
    console.log('Initializing...');
  };

  // Public API
  return {
    init,
    getState: () => state
  };
})();

// Usage
ExampleModule.init();
```

**JavaScript Standards:**
- Use vanilla JavaScript (no jQuery)
- Use modern ES6+ syntax
- Use const/let instead of var
- Add JSDoc comments for functions
- Use meaningful variable names
- Keep functions small and focused
- Avoid global variables (use modules)

### CSS Code

```css
/* Component: Example Component */

.example-component {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
}

.example-component__title {
  font-size: 1.5rem;
  font-weight: bold;
  color: var(--color-primary);
}

.example-component__title--active {
  color: var(--color-success);
}

@media (max-width: 768px) {
  .example-component {
    flex-direction: column;
  }
}
```

**CSS Standards:**
- Use BEM naming convention (Block__Element--Modifier)
- Use CSS variables for colors and spacing
- Mobile-first approach
- Keep specificity low
- Group related properties
- Add comments for sections

---

## 💬 Commit Messages

Use clear, descriptive commit messages:

### Format
```
<type>: <subject>

<body>

<footer>
```

### Type
- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation
- `style:` Code style changes
- `refactor:` Code refactoring
- `perf:` Performance improvements
- `test:` Adding or updating tests
- `chore:` Build, dependencies, etc.

### Examples

```bash
# Good
git commit -m "feat: Add business search functionality"
git commit -m "fix: Correct map marker positioning on mobile"
git commit -m "docs: Update README with API endpoints"
git commit -m "refactor: Simplify authentication flow"

# Avoid
git commit -m "update"
git commit -m "fix stuff"
git commit -m "WIP"
```

---

## 📤 Pull Request Process

### Before Submitting

1. **Ensure your branch is up to date:**
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. **Run tests:**
   ```bash
   npm test
   ```

3. **Test locally:**
   ```bash
   php -S localhost:8000
   ```

### Creating a Pull Request

1. **Push your branch:**
   ```bash
   git push origin feature/my-feature
   ```

2. **Go to GitHub** and create a Pull Request
3. **Fill in the PR template** with:
   - **Title:** Clear description of changes
   - **Description:** What does this PR do?
   - **Related Issues:** Link any related issues
   - **Changes Made:** List specific changes
   - **Testing:** How was this tested?

### PR Template

```markdown
## Description
Brief description of changes

## Related Issues
Fixes #123

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Documentation update
- [ ] Code refactoring

## Changes Made
- Change 1
- Change 2
- Change 3

## Testing
Describe testing performed

## Checklist
- [ ] Code follows style guidelines
- [ ] Tests have been added/updated
- [ ] Documentation has been updated
- [ ] No breaking changes
- [ ] Changes tested locally
```

### Review Process

- Maintainers will review your PR
- Address any requested changes
- Rebase if needed
- PR will be merged when approved

---

## 🐛 Reporting Issues

### Issue Template

**Title:** Clear, concise description

**Description:**
```markdown
## Description
Brief description of the issue

## Reproduction Steps
1. Step 1
2. Step 2
3. Step 3

## Expected Behavior
What should happen

## Actual Behavior
What actually happens

## Screenshots
Add screenshots if applicable

## Environment
- Browser: 
- OS: 
- PHP Version: 
- Node Version:

## Additional Context
Any other relevant information
```

---

## 💡 Feature Requests

### Feature Request Template

```markdown
## Description
Describe the desired feature

## Motivation
Why is this feature needed?

## Proposed Solution
How should this be implemented?

## Alternatives Considered
Any alternative approaches?

## Additional Context
Any other relevant information
```

---

## 📚 Resources

- [PRD.md](PRD.md) - Product Requirements
- [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md) - Architecture Overview
- [README.md](README.md) - Getting Started

---

## ❓ Questions?

- Open an issue for questions
- Check existing issues/discussions
- Contact: contact@halalmap.de

---

**Thank you for contributing to Halal Map! 🙏**
