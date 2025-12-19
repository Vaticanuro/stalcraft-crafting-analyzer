// Класс для расчета цепочек крафта
class ChainCalculator {
    constructor(data) {
        this.data = data;
    }
    
    calculateChain(startItemId, maxDepth = 5, showFullChain = true) {
        console.log(`Расчет цепочки для предмета ${startItemId}, глубина: ${maxDepth}`);
        
        const chain = {
            startItem: startItemId,
            maxDepth: maxDepth,
            nodes: new Map(),
            edges: [],
            timestamp: Date.now()
        };
        
        // Рекурсивный поиск
        this.findRecipes(startItemId, chain, 0, maxDepth, showFullChain, new Set());
        
        // Расчет статистик
        chain.calculateStats = () => this.calculateStats(chain);
        
        return chain;
    }
    
    findRecipes(itemId, chain, depth, maxDepth, showFullChain, visited) {
        if (depth > maxDepth || visited.has(itemId)) {
            return;
        }
        
        visited.add(itemId);
        
        // Добавляем узел предмета
        if (!chain.nodes.has(itemId)) {
            const item = this.data.items.get(itemId);
            chain.nodes.set(itemId, {
                type: 'item',
                id: itemId,
                name: item?.name?.lines?.ru || item?.name || itemId,
                rank: item?.color || 'DEFAULT',
                depth: depth
            });
        }
        
        // Ищем рецепты, где этот предмет является результатом (обратный поиск)
        const recipesAsResult = this.data.recipesByResult.get(itemId) || [];
        
        for (const recipe of recipesAsResult) {
            const recipeId = `recipe_${recipe.bench || 'barter'}_${itemId}_${depth}`;
            
            // Добавляем узел рецепта
            chain.nodes.set(recipeId, {
                type: 'recipe',
                id: recipeId,
                recipe: recipe,
                recipeType: recipe.bench ? 'craft' : 'barter',
                depth: depth + 1
            });
            
            // Добавляем связь: рецепт -> предмет
            chain.edges.push({
                from: recipeId,
                to: itemId,
                type: 'produces',
                amount: recipe.result?.[0]?.amount || 1
            });
            
            // Обрабатываем ингредиенты рецепта
            if (recipe.ingredients) {
                recipe.ingredients.forEach(ingredient => {
                    const ingredientId = ingredient.item;
                    
                    // Добавляем связь: ингредиент -> рецепт
                    chain.edges.push({
                        from: ingredientId,
                        to: recipeId,
                        type: 'requires',
                        amount: ingredient.amount
                    });
                    
                    // Рекурсивно ищем рецепты для ингредиента
                    this.findRecipes(ingredientId, chain, depth + 1, maxDepth, showFullChain, new Set(visited));
                });
            }
        }
        
        // Если показываем полную цепочку, ищем где этот предмет используется как ингредиент
        if (showFullChain) {
            const recipesAsIngredient = this.data.recipesByIngredient.get(itemId) || [];
            
            for (const recipe of recipesAsIngredient) {
                const resultId = Array.isArray(recipe.result) ? recipe.result[0]?.item : recipe.item;
                if (!resultId) continue;
                
                const recipeId = `recipe_${recipe.bench || 'barter'}_${resultId}_${depth}`;
                
                // Добавляем узел рецепта, если его еще нет
                if (!chain.nodes.has(recipeId)) {
                    chain.nodes.set(recipeId, {
                        type: 'recipe',
                        id: recipeId,
                        recipe: recipe,
                        recipeType: recipe.bench ? 'craft' : 'barter',
                        depth: depth - 1
                    });
                }
                
                // Добавляем связь: рецепт -> результат
                if (!chain.edges.some(e => e.from === recipeId && e.to === resultId)) {
                    chain.edges.push({
                        from: recipeId,
                        to: resultId,
                        type: 'produces',
                        amount: recipe.result?.[0]?.amount || 1
                    });
                }
                
                // Добавляем связь: предмет -> рецепт
                if (!chain.edges.some(e => e.from === itemId && e.to === recipeId)) {
                    chain.edges.push({
                        from: itemId,
                        to: recipeId,
                        type: 'requires',
                        amount: recipe.ingredients?.find(i => i.item === itemId)?.amount || 1
                    });
                }
                
                // Рекурсивно ищем для результата (вперед по цепочке)
                this.findRecipes(resultId, chain, depth - 1, maxDepth, showFullChain, new Set(visited));
            }
        }
    }
    
    calculateStats(chain) {
        const stats = {
            totalSteps: chain.edges.length,
            uniqueItems: Array.from(chain.nodes.values()).filter(n => n.type === 'item').length,
            craftRecipes: 0,
            barterRecipes: 0,
            totalCost: 0,
            totalEnergy: 0
        };
        
        // Подсчет рецептов и ресурсов
        chain.nodes.forEach(node => {
            if (node.type === 'recipe') {
                if (node.recipeType === 'craft') {
                    stats.craftRecipes++;
                    stats.totalEnergy += node.recipe.energy || 0;
                } else {
                    stats.barterRecipes++;
                }
                
                // Расчет стоимости (базовый)
                if (node.recipe.ingredients) {
                    node.recipe.ingredients.forEach(ing => {
                        const item = this.data.items.get(ing.item);
                        if (item?.infoBlocks) {
                            const priceBlock = item.infoBlocks.find(block => 
                                block.elements?.some(e => e.key?.key === 'core.tooltip.info.base_price')
                            );
                            if (priceBlock) {
                                const priceText = priceBlock.elements.find(e => 
                                    e.key?.key === 'core.tooltip.info.base_price'
                                )?.value?.lines?.ru;
                                if (priceText) {
                                    const price = parseFloat(priceText.replace(/[^\d.]/g, '')) || 0;
                                    stats.totalCost += price * ing.amount;
                                }
                            }
                        }
                    });
                }
            }
        });
        
        stats.totalCost = Math.round(stats.totalCost);
        
        return stats;
    }
    
    // Поиск оптимальной цепочки крафта
    findOptimalChain(targetItemId, availableResources = new Map()) {
        // TODO: Реализовать алгоритм поиска оптимального пути
        // с учетом доступных ресурсов
        console.log('Поиск оптимальной цепочки еще не реализован');
        return null;
    }
}